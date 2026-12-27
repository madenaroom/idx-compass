import type {
  BrainAnalysis,
  BrainId,
  CoachGradeResponse,
  CoachLessonResponse,
  ConsensusSummary,
  Language,
  OllamaStatusResponse,
  StanceType,
} from '../src/types/idx.ts';
import type { LiveStockSnapshot, LiveTechnicalLevels } from './marketData.ts';

export const DEFAULT_OLLAMA_BASE_URL = (process.env.OLLAMA_BASE_URL || 'http://localhost:11434').replace(/\/+$/, '');
export const DEFAULT_OLLAMA_MODEL = (process.env.OLLAMA_MODEL || 'qwen2.5:7b').trim();

const ALLOWED_LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

function getConfiguredHostOrigin(): string | null {
  try {
    return new URL(DEFAULT_OLLAMA_BASE_URL).origin;
  } catch {
    return null;
  }
}

/**
 * Validates that a user-provided Ollama base URL targets only http(s) loopback addresses
 * (localhost / 127.0.0.1 / ::1) or the operator's explicitly configured OLLAMA_BASE_URL origin.
 */
export function validateOllamaBaseUrl(raw: unknown): string {
  const candidate =
    typeof raw === 'string' && raw.trim() ? raw.trim().replace(/\/+$/, '') : DEFAULT_OLLAMA_BASE_URL;

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return DEFAULT_OLLAMA_BASE_URL;
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Ollama base URL must use http:// or https://');
  }

  const configuredOrigin = getConfiguredHostOrigin();
  const isLoopback = ALLOWED_LOOPBACK_HOSTS.has(parsed.hostname.toLowerCase());
  const isConfiguredOrigin = configuredOrigin !== null && parsed.origin === configuredOrigin;

  if (!isLoopback && !isConfiguredOrigin) {
    throw new Error('Ollama URL must point to localhost / 127.0.0.1 (or the server OLLAMA_BASE_URL).');
  }

  return parsed.origin;
}

export function validateOllamaModel(raw: unknown): string {
  const candidate = typeof raw === 'string' && raw.trim() ? raw.trim() : DEFAULT_OLLAMA_MODEL;
  if (!/^[a-zA-Z0-9._:/-]{1,80}$/.test(candidate)) {
    return DEFAULT_OLLAMA_MODEL;
  }
  return candidate;
}

export async function probeOllamaStatus(rawBaseUrl?: unknown): Promise<OllamaStatusResponse> {
  let baseUrl = DEFAULT_OLLAMA_BASE_URL;
  try {
    baseUrl = validateOllamaBaseUrl(rawBaseUrl);
  } catch (err) {
    return {
      connected: false,
      baseUrl: DEFAULT_OLLAMA_BASE_URL,
      models: [],
      error: err instanceof Error ? err.message : 'Invalid Ollama URL',
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3500);
  try {
    const res = await fetch(`${baseUrl}/api/tags`, { signal: controller.signal });
    if (!res.ok) {
      return {
        connected: false,
        baseUrl,
        models: [],
        error: `HTTP ${res.status} from local Ollama endpoint`,
      };
    }
    const json = (await res.json()) as { models?: Array<{ name?: string }> };
    const models = Array.isArray(json.models)
      ? json.models.map((m) => String(m?.name || '').trim()).filter(Boolean)
      : [];
    return { connected: true, baseUrl, models };
  } catch {
    return {
      connected: false,
      baseUrl,
      models: [],
      error: 'Local Ollama server is not reachable. Start Ollama or use built-in quantitative mode.',
    };
  } finally {
    clearTimeout(timeout);
  }
}

export function parseJsonFromModelText<T>(rawText: string | undefined): T {
  const trimmed = (rawText || '').trim();
  if (!trimmed) {
    throw new Error('Local model returned an empty response.');
  }
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenceMatch ? fenceMatch[1].trim() : trimmed;
  try {
    return JSON.parse(candidate) as T;
  } catch {
    const firstBrace = candidate.indexOf('{');
    const lastBrace = candidate.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(candidate.slice(firstBrace, lastBrace + 1)) as T;
    }
    throw new Error('Could not parse structured JSON from local model output.');
  }
}

export async function runLocalOllamaJson<T>(params: {
  systemInstruction: string;
  userPrompt: string;
  schema: Record<string, unknown>;
  baseUrl?: unknown;
  model?: unknown;
  imageBase64?: string | null;
  timeoutMs?: number;
}): Promise<T> {
  const baseUrl = validateOllamaBaseUrl(params.baseUrl);
  const model = validateOllamaModel(params.model);
  const timeoutMs = params.timeoutMs ?? 25_000;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  const systemWithSchema = `${params.systemInstruction}\n\nRespond ONLY with a valid JSON object matching this schema (no markdown fences, no commentary):\n${JSON.stringify(params.schema)}`;

  const messages: Array<{ role: string; content: string; images?: string[] }> = [
    { role: 'system', content: systemWithSchema },
    {
      role: 'user',
      content: params.userPrompt,
      ...(params.imageBase64 ? { images: [params.imageBase64] } : {}),
    },
  ];

  try {
    const res = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        messages,
        format: 'json',
        stream: false,
        options: {
          temperature: 0.25,
        },
      }),
    });

    if (!res.ok) {
      const err = new Error(`Ollama HTTP ${res.status}`);
      (err as Error & { code?: string }).code = 'OLLAMA_OFFLINE';
      throw err;
    }

    const json = (await res.json()) as {
      message?: { content?: string };
      response?: string;
    };
    const rawText = json.message?.content ?? json.response ?? '';
    return parseJsonFromModelText<T>(rawText);
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Deterministic quantitative Brain A / B / C analysis so the app stays 100% useful
 * at $0 even when local Ollama is offline or not installed yet.
 */
export function buildQuantitativeBrainAnalysis(params: {
  brainId: BrainId;
  brainName: string;
  ticker: string;
  lang: Language;
  snapshot: LiveStockSnapshot | null;
  tech: LiveTechnicalLevels | null;
}): Omit<BrainAnalysis, 'sources' | 'fetchedAt'> {
  const { brainId, brainName, ticker, lang, snapshot, tech } = params;
  const isId = lang === 'id';
  const close = snapshot?.close ?? null;
  const sma20 = snapshot?.sma20 ?? null;
  const sma50 = snapshot?.sma50 ?? null;
  const sma200 = snapshot?.sma200 ?? null;
  const rsi = snapshot?.rsi14 ?? null;
  const pe = snapshot?.peRatio ?? null;
  const pbv = snapshot?.pbv ?? null;
  const roe = snapshot?.roe ?? null;
  const der = snapshot?.der ?? null;
  const divYield = snapshot?.dividendYield ?? null;
  const sup = tech?.supportLevels?.[0];
  const res = tech?.resistanceLevels?.[0];

  const fmt = (v: number | null | undefined) =>
    v !== null && v !== undefined && Number.isFinite(v) ? `Rp ${Math.round(v).toLocaleString('id-ID')}` : '—';

  const stanceLabel = (s: StanceType) =>
    isId
      ? s === 'bullish'
        ? 'Bullish / Setup Beli'
        : s === 'bearish'
          ? 'Bearish / Hindari'
          : 'Netral / Tunggu'
      : s === 'bullish'
        ? 'Bullish / Buy Setup'
        : s === 'bearish'
          ? 'Bearish / Avoid'
          : 'Neutral / Wait';

  const keyMetricsCited: string[] = [];
  if (close !== null) keyMetricsCited.push(`Price ${fmt(close)}`);
  if (rsi !== null) keyMetricsCited.push(`RSI ${rsi.toFixed(1)}`);
  if (pe !== null) keyMetricsCited.push(`P/E ${pe.toFixed(1)}x`);
  if (pbv !== null) keyMetricsCited.push(`P/BV ${pbv.toFixed(2)}x`);
  if (roe !== null) keyMetricsCited.push(`ROE ${roe.toFixed(1)}%`);
  if (der !== null) keyMetricsCited.push(`DER ${der.toFixed(2)}x`);
  if (divYield !== null) keyMetricsCited.push(`Yield ${divYield.toFixed(2)}%`);

  if (brainId === 'brain_a') {
    const above20 = close !== null && sma20 !== null && close >= sma20;
    const above50 = close !== null && sma50 !== null && close >= sma50;
    const above200 = close !== null && sma200 !== null && close >= sma200;
    const score = (above20 ? 1 : 0) + (above50 ? 1 : 0) + (above200 ? 1 : 0);
    const stance: StanceType = score >= 3 ? 'bullish' : score === 0 ? 'bearish' : 'neutral';

    return {
      brainId,
      brainName,
      stance,
      stanceLabel: stanceLabel(stance),
      sourceMode: 'quantitative_fallback',
      headline: isId
        ? `${ticker} berada ${score === 3 ? 'di atas semua' : score === 0 ? 'di bawah semua' : `di atas ${score} dari 3`} moving average utama.`
        : `${ticker} trades ${score === 3 ? 'above all 3' : score === 0 ? 'below all 3' : `above ${score} of 3`} core moving averages.`,
      thesis: isId
        ? `Dari sisi tren & momentum, penutupan ${fmt(close)} dibandingkan SMA20 (${fmt(sma20)}), SMA50 (${fmt(sma50)}), dan SMA200 (${fmt(sma200)}). RSI(14) berada di ${rsi !== null ? rsi.toFixed(1) : '—'}.`
        : `Trend alignment compares last close ${fmt(close)} against SMA20 (${fmt(sma20)}), SMA50 (${fmt(sma50)}), and SMA200 (${fmt(sma200)}). RSI(14) reads ${rsi !== null ? rsi.toFixed(1) : '—'}.`,
      keyMetricsCited: keyMetricsCited.slice(0, 4),
      bullPoints: isId
        ? [
            above200 ? 'Struktur jangka panjang positif di atas SMA200.' : 'Berpotensi memantul jika kembali menembus SMA20.',
            `Area resistance terdekat berada di kisaran ${fmt(res)}.`,
          ]
        : [
            above200 ? 'Long-term structure holds constructively above SMA200.' : 'Rebound watch if price reclaims SMA20 with volume.',
            `Nearest upside pivot sits around ${fmt(res)}.`,
          ],
      bearPoints: isId
        ? [
            !above50 ? 'Tekanan jangka menengah masih tertahan di bawah SMA50.' : 'Waspadai potensi pullback bila RSI mendekati jenuh beli.',
            `Kehilangan support ${fmt(sup)} melemahkan momentum naik.`,
          ]
        : [
            !above50 ? 'Medium-term pressure remains capped beneath SMA50.' : 'Watch for short-term pullback if momentum cools.',
            `Losing ${fmt(sup)} weakens the current trend structure.`,
          ],
      entryCondition: isId
        ? `Pantau konfirmasi penutupan di atas ${fmt(res ?? sma20)} dengan volume di atas rata-rata.`
        : `Wait for a decisive close above ${fmt(res ?? sma20)} backed by expanding volume.`,
      invalidationTrigger: isId
        ? `Penutupan tegas di bawah ${fmt(sup ?? sma50)}.`
        : `Clean daily close below ${fmt(sup ?? sma50)}.`,
      riskWarning: isId
        ? 'Jangan mengejar breakout tanpa konfirmasi volume; verifikasi order book di Stockbit.'
        : 'Avoid chasing thin-volume breakouts; verify live order book depth in Stockbit.',
      dataToChangeMind: isId
        ? `Pergeseran harga melintasi SMA200 (${fmt(sma200)}) atau lonjakan volume breakout.`
        : `Decisive cross across SMA200 (${fmt(sma200)}) with strong participation.`,
    };
  }

  if (brainId === 'brain_b') {
    const goodPe = pe !== null && pe > 0 && pe <= 15;
    const goodRoe = roe !== null && roe >= 15;
    const goodYield = divYield !== null && divYield >= 4;
    const highVal = pe !== null && pe > 25;
    const valScore = (goodPe ? 1 : 0) + (goodRoe ? 1 : 0) + (goodYield ? 1 : 0) - (highVal ? 1 : 0);
    const stance: StanceType = valScore >= 2 ? 'bullish' : valScore < 0 ? 'bearish' : 'neutral';

    return {
      brainId,
      brainName,
      stance,
      stanceLabel: stanceLabel(stance),
      sourceMode: 'quantitative_fallback',
      headline: isId
        ? `Valuasi ${ticker}: P/E ${pe !== null ? `${pe.toFixed(1)}x` : '—'}, P/BV ${pbv !== null ? `${pbv.toFixed(2)}x` : '—'}, ROE ${roe !== null ? `${roe.toFixed(1)}%` : '—'}.`
        : `Valuation check: P/E ${pe !== null ? `${pe.toFixed(1)}x` : '—'}, P/BV ${pbv !== null ? `${pbv.toFixed(2)}x` : '—'}, ROE ${roe !== null ? `${roe.toFixed(1)}%` : '—'}.`,
      thesis: isId
        ? `Secara fundamental publik, profil ${snapshot?.sector || 'sektor ini'} perlu dibaca bersama profitabilitas (ROE), utang (DER ${der !== null ? `${der.toFixed(2)}x` : '—'}), dan yield dividen (${divYield !== null ? `${divYield.toFixed(2)}%` : '—'}).`
        : `Public fundamentals for ${snapshot?.sector || 'this sector'} should weigh profitability (ROE), leverage (DER ${der !== null ? `${der.toFixed(2)}x` : '—'}), and dividend yield (${divYield !== null ? `${divYield.toFixed(2)}%` : '—'}) against peers.`,
      keyMetricsCited: keyMetricsCited.slice(0, 4),
      bullPoints: isId
        ? [
            goodRoe ? `ROE kuat (${roe?.toFixed(1)}%) mendukung kualitas bisnis.` : 'Pantau tren pertumbuhan laba kuartalan berikutnya.',
            goodYield ? `Dividend yield ${divYield?.toFixed(2)}% memberi bantalan nilai.` : `Margin of safety lebih baik dekat support ${fmt(sup)}.`,
          ]
        : [
            goodRoe ? `Healthy ROE (${roe?.toFixed(1)}%) signals solid capital efficiency.` : 'Track upcoming quarterly earnings consistency.',
            goodYield ? `Dividend yield of ${divYield?.toFixed(2)}% provides income cushion.` : `Deeper margin of safety near ${fmt(sup)}.`,
          ],
      bearPoints: isId
        ? [
            highVal ? 'Valuasi P/E di atas 25x menuntut pertumbuhan laba tinggi.' : 'Bandingkan rasio terhadap emiten sejenis di sektor yang sama.',
            'Data laporan keuangan terbaru tetap perlu diverifikasi di keterbukaan informasi BEI.',
          ]
        : [
            highVal ? 'Elevated P/E (>25x) leaves less room for earnings misses.' : 'Verify ratios directly against sector peers before sizing up.',
            'Confirm exact filing period in official IDX disclosures.',
          ],
      entryCondition: isId
        ? `Akumulasi bertahap hanya jika harga dekat support nilai (${fmt(sup)}) dan laba tetap tumbuh.`
        : `Scale in gradually only near value support (${fmt(sup)}) if earnings remain intact.`,
      invalidationTrigger: isId
        ? 'Penurunan ROE signifikan atau lonjakan utang di laporan keuangan berikutnya.'
        : 'Material drop in ROE or rising leverage in the next quarterly filing.',
      riskWarning: isId
        ? 'Untuk saham perbankan, DER tinggi adalah normal karena dana pihak ketiga tercatat sebagai liabilitas.'
        : 'For banks, elevated DER is structurally normal because customer deposits sit on liabilities.',
      dataToChangeMind: isId
        ? 'Rilis laporan keuangan kuartalan baru (pendapatan, margin, dan EPS YoY).'
        : 'Next quarterly filing showing margin, revenue, or EPS YoY inflection.',
    };
  }

  // brain_c: Risk & Mean-Reversion
  const oversold = rsi !== null && rsi < 35;
  const overbought = rsi !== null && rsi > 68;
  const stance: StanceType = oversold ? 'neutral' : overbought ? 'bearish' : 'neutral';

  return {
    brainId,
    brainName,
    stance,
    stanceLabel: stanceLabel(stance),
    sourceMode: 'quantitative_fallback',
    headline: isId
      ? oversold
        ? `RSI ${rsi?.toFixed(1)} mendekati jenuh jual — pantau stabilisasi sebelum entry.`
        : overbought
          ? `RSI ${rsi?.toFixed(1)} jenuh beli — risiko koreksi jangka pendek meningkat.`
          : `RSI ${rsi !== null ? rsi.toFixed(1) : '—'} berada di zona netral; utamakan rasio Risk-to-Reward.`
      : oversold
        ? `RSI ${rsi?.toFixed(1)} leans oversold — wait for stabilization before entering.`
        : overbought
          ? `RSI ${rsi?.toFixed(1)} leans overbought — pullback risk is elevated.`
          : `RSI ${rsi !== null ? rsi.toFixed(1) : '—'} is neutral; prioritize asymmetric Risk-to-Reward.`,
    thesis: isId
      ? `Fokus utama adalah melindungi modal: jarak dari ${fmt(close)} ke support (${fmt(sup)}) dibanding potensi ke resistance (${fmt(res)}) menentukan apakah skenario layak diuji di Stockbit Virtual Trading.`
      : `Capital defense comes first: measure distance from ${fmt(close)} to support (${fmt(sup)}) versus upside to resistance (${fmt(res)}) before sizing a single lot.`,
    keyMetricsCited: keyMetricsCited.slice(0, 4),
    bullPoints: isId
      ? [
          `Support terdekat ${fmt(sup)} menjadi patokan risiko terukur.`,
          'Disiplin ukuran posisi 1%–2% menjaga ketahanan akun saat whipsaw.',
        ]
      : [
          `Nearest support ${fmt(sup)} anchors a measurable invalidation level.`,
          'Capping risk at 1%–2% per idea protects equity during whipsaws.',
        ],
    bearPoints: isId
      ? [
          overbought ? 'Membeli saat RSI tinggi memperbesar jarak stop-loss.' : 'Pergerakan sideways bisa memicu false signal berulang.',
          'Waspadai batas ARA/ARB yang dapat mengunci likuiditas.',
        ]
      : [
          overbought ? 'Chasing extended RSI stretches stop-loss distance.' : 'Range-bound chop can trigger repeated fakeouts.',
          'Respect daily ARA/ARB limits that can freeze exit liquidity.',
        ],
    entryCondition: isId
      ? 'Pastikan R:R minimal 1:1,5 setelah fee beli 0,15% dan fee jual 0,25%.'
      : 'Require at least 1:1.5 Reward-to-Risk after 0.15% buy / 0.25% sell fees.',
    invalidationTrigger: isId
      ? `Stop-loss ketat di bawah ${fmt(sup)} (hitung ulang dengan Kalkulator Lot).`
      : `Hard stop below ${fmt(sup)} (size exact lots in the Lot Calculator).`,
    riskWarning: isId
      ? 'Jangan pernah menggeser stop-loss lebih jauh saat harga turun.'
      : 'Never widen your stop-loss after entering a position.',
    dataToChangeMind: isId
      ? 'Konfirmasi candle rejection di support disertai volume beli yang sehat.'
      : 'Clean rejection candle at support backed by constructive volume.',
  };
}

export function buildQuantitativeConsensus(
  ticker: string,
  lang: Language,
  summaries: Array<{ brainName: string; stance: string; headline: string }>
): ConsensusSummary {
  const isId = lang === 'id';
  const bulls = summaries.filter((s) => s.stance === 'bullish').length;
  const bears = summaries.filter((s) => s.stance === 'bearish').length;
  const neutrals = summaries.length - bulls - bears;

  return {
    sourceMode: 'quantitative_fallback',
    overallTone: isId
      ? `Mode kuantitatif offline (${bulls} Bullish, ${neutrals} Netral, ${bears} Bearish) untuk ${ticker}.`
      : `Offline quantitative synthesis (${bulls} Bullish, ${neutrals} Neutral, ${bears} Bearish) for ${ticker}.`,
    agreements: isId
      ? [
          'Selalu verifikasi order book live dan biaya transaksi (0,15% / 0,25%) sebelum order.',
          'Gunakan ukuran posisi maksimal 1%–2% risiko modal per skenario.',
        ]
      : [
          'Always cross-check live order book depth and fees (0.15% / 0.25%) before ordering.',
          'Keep max risk within 1%–2% of capital per trade scenario.',
        ],
    clashes: isId
      ? [
          bulls > 0 && bears > 0
            ? 'Sinyal momentum dan risiko/valuasi belum sepenuhnya selaras.'
            : 'Perbedaan fokus waktu: tren jangka pendek vs valuasi fundamental.',
        ]
      : [
          bulls > 0 && bears > 0
            ? 'Momentum signals conflict with valuation or risk-defense caution.'
            : 'Timeframe focus differs between short-term trend and medium-term fundamentals.',
        ],
    pivotalDataPoint: isId
      ? 'Penutupan harian disertai volume kuat di luar rentang support/resistance terdekat.'
      : 'Decisive daily close with volume outside the nearest support/resistance band.',
  };
}

export function buildFallbackCoachLesson(
  ticker: string,
  lang: Language,
  topic: string
): Omit<CoachLessonResponse, 'sources' | 'fetchedAt'> {
  const isId = lang === 'id';
  return {
    topic,
    sourceMode: 'quantitative_fallback',
    title: isId ? `Ringkasan Cepat: ${topic}` : `Quick Guide: ${topic}`,
    simpleExplanation: isId
      ? `${topic} membantu trader membaca konteks harga dan risiko dengan lebih terukur berdasarkan data pasar publik.`
      : `${topic} helps traders frame price context and risk objectively using public market data.`,
    idxExample: isId
      ? `Pada ${ticker}.JK (1 lot = 100 lembar), selalu cek harga penutupan terhadap area support/resistance serta hitung batas rugi maksimal 1%–2% modal sebelum simulasi di Stockbit Virtual Trading.`
      : `On ${ticker}.JK (1 lot = 100 shares), always compare closing price against support/resistance and cap max loss at 1%–2% of capital before practicing in Stockbit Virtual Trading.`,
    keyTakeaways: isId
      ? [
          'Gunakan indikator sebagai konfirmasi, bukan satu-satunya alasan entry.',
          'Selalu perhitungkan fee beli 0,15% dan fee jual 0,25% saat menghitung target.',
          'Tentukan titik invalidasi (stop-loss) sebelum menekan tombol beli.',
        ]
      : [
          'Use indicators for confirmation rather than standalone buy/sell triggers.',
          'Always factor in 0.15% buy and 0.25% sell fees when setting targets.',
          'Define your invalidation level (stop-loss) before entering any trade.',
        ],
    commonMistake: isId
      ? 'Masuk posisi hanya karena satu indikator terlihat “murah” atau FOMO mengikuti kenaikan tajam tanpa rencana stop-loss.'
      : 'Entering solely because one indicator looks “cheap” or chasing a spike without a predefined stop-loss.',
    practiceQuestion: {
      prompt: isId
        ? `Sebelum menguji ide ${topic} pada ${ticker}.JK, langkah manajemen risiko mana yang paling tepat?`
        : `Before testing a ${topic} idea on ${ticker}.JK, which risk-management step comes first?`,
      options: isId
        ? [
            'Menentukan stop-loss dan menghitung lot agar risiko maksimal 1%–2% modal',
            'Membeli sebanyak mungkin lot supaya untung lebih cepat',
            'Mengabaikan fee transaksi karena nilainya kecil',
            'Menahan rugi tanpa batas sambil berharap harga memantul',
          ]
        : [
            'Set a stop-loss and size whole lots so max risk stays within 1%–2%',
            'Buy maximum lots to speed up profits',
            'Ignore trading fees because they are small',
            'Hold losers indefinitely hoping for a bounce',
          ],
      correctIndex: 0,
      hint: isId
        ? 'Lindungi modal terlebih dahulu sebelum mengejar potensi keuntungan.'
        : 'Protect capital first before focusing on potential upside.',
    },
  };
}

export function buildFallbackCoachGrade(params: {
  lang: Language;
  correctIndex: number;
  selectedIndex: number;
}): CoachGradeResponse {
  const isCorrect = params.selectedIndex === params.correctIndex;
  const isId = params.lang === 'id';
  return {
    isCorrect,
    sourceMode: 'quantitative_fallback',
    scoreLabel: isId ? (isCorrect ? 'Benar' : 'Tinjau Ulang') : isCorrect ? 'Correct' : 'Review',
    explanation: isId
      ? isCorrect
        ? 'Pilihanmu tepat! Disiplin risiko selalu menjadi fondasi sebelum mengejar profit.'
        : 'Pilihan tersebut berisiko tinggi. Pastikan selalu menentukan batas rugi dan ukuran lot terlebih dahulu.'
      : isCorrect
        ? 'Right choice! Defining risk before reward keeps trading sustainable.'
        : 'That option exposes too much downside. Always anchor stop-loss and lot sizing first.',
    whatYouMissed: isId
      ? isCorrect
        ? 'Tambahkan alasan tertulis untuk memperkuat kebiasaan evaluasi.'
        : 'Ingat fee Stockbit 0,15%/0,25% dan aturan 1 lot = 100 lembar saat merencanakan order.'
      : isCorrect
        ? 'Try writing your reasoning next time to sharpen decision review.'
        : 'Remember Stockbit 0.15%/0.25% fees and 1 lot = 100 shares when planning orders.',
    nextHabit: isId
      ? 'Uji skenario di Kalkulator Lot dan cek Ceklis Stockbit sebelum transaksi nyata.'
      : 'Run your numbers through the Lot Calculator and Stockbit Checklist before risking real Rupiah.',
  };
}
