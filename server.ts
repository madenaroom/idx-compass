import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import {
  buildFallbackCoachGrade,
  buildFallbackCoachLesson,
  buildQuantitativeBrainAnalysis,
  buildQuantitativeConsensus,
  probeOllamaStatus,
  runLocalOllamaJson,
} from './server/ollama.ts';
import {
  buildGroundingSources,
  buildLiveContextBlock,
  fetchIdxNews,
  fetchIdxOhlcv,
  fetchIdxSnapshot,
  fetchIdxSnapshotsBatch,
  fetchIdxTechnicalLevels,
  formatMarketCapIdr,
  formatNetIncomeIdr,
  type LiveStockSnapshot,
} from './server/marketData.ts';
import {
  BRAIN_SCHEMA,
  buildBrainPrompt,
  buildChartAnalystPrompt,
  buildChartIntelPrompt,
  buildCoachGradePrompt,
  buildCoachLessonPrompt,
  buildConsensusPrompt,
  buildFundamentalsCommentaryPrompt,
  CHART_ANALYST_SCHEMA,
  CHART_INTEL_SCHEMA,
  COACH_GRADE_SCHEMA,
  COACH_LESSON_SCHEMA,
  CONSENSUS_SCHEMA,
  FUNDAMENTALS_COMMENTARY_SCHEMA,
  getBrainName,
} from './server/prompts.ts';
import type {
  BrainAnalysis,
  BrainId,
  ChartAnalystResponse,
  ChartIntelResponse,
  ChartTimeframe,
  CoachGradeResponse,
  CoachLessonResponse,
  ConsensusSummary,
  DataSourceMode,
  FundamentalMetricItem,
  Language,
  MultiTimeframeBiasItem,
  OhlcvResponse,
  OllamaClientJob,
  WatchlistStockItem,
} from './src/types/idx.ts';
import { normalizeIdxTicker } from './src/utils/idxMath.ts';
import {
  buildQuantitativeChartAnalysis,
  classifyTrendBias,
  computeAtr14,
  computeEma,
  detectCandlePatterns,
  detectSwingPoints,
  detectVolumeSpikes,
  formatTimeframeLabel,
  isValidPngBase64,
  latestValue,
  sanitizeOhlcvCandles,
} from './src/utils/ohlcvAnalysis.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const VALID_BRAINS: BrainId[] = ['brain_a', 'brain_b', 'brain_c'];
const VALID_TIMEFRAMES: ChartTimeframe[] = ['5', '15', '60', '240', 'D', 'W'];

function parseTimeframe(val: unknown): ChartTimeframe {
  return VALID_TIMEFRAMES.includes(val as ChartTimeframe) ? (val as ChartTimeframe) : 'D';
}

function parseLanguage(val: unknown): Language {
  return val === 'id' ? 'id' : 'en';
}

function parseTicker(val: unknown): string | null {
  if (typeof val !== 'string') return null;
  const normalized = normalizeIdxTicker(val);
  return normalized.isValid ? normalized.symbol : null;
}

function sanitizeShortText(val: unknown, maxLen = 500): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function handleApiError(res: Response, err: unknown) {
  const message = err instanceof Error ? err.message.slice(0, 200) : 'Request failed.';
  res.status(502).json({
    error: 'upstream',
    message,
  });
}

function buildAuthoritativeMetrics(
  snap: LiveStockSnapshot | null,
  lang: Language,
  tutorNotesByKey: Partial<Record<string, string>>
): FundamentalMetricItem[] {
  const notVerified = lang === 'id' ? 'Belum terverifikasi' : 'Not verified';
  const asOf = snap ? snap.fetchedAt.slice(0, 10) : '';
  const sourceName = snap ? snap.sourceName : '';

  const defs: Array<{
    key: string;
    labelEn: string;
    labelId: string;
    rawValue: number | null;
    formatted: string;
    assessment: FundamentalMetricItem['assessment'];
    fallbackNoteEn: string;
    fallbackNoteId: string;
  }> = [
    {
      key: 'market_cap',
      labelEn: 'Market Cap',
      labelId: 'Kapitalisasi Pasar',
      rawValue: snap?.marketCap ?? null,
      formatted: formatMarketCapIdr(snap?.marketCap ?? null),
      assessment: snap?.marketCap ? (snap.marketCap >= 50e12 ? 'strong' : 'moderate') : 'unverified',
      fallbackNoteEn: 'Total equity market value (share price × shares outstanding).',
      fallbackNoteId: 'Total nilai pasar ekuitas (harga saham × jumlah saham beredar).',
    },
    {
      key: 'pe_ratio',
      labelEn: 'P/E Ratio (TTM)',
      labelId: 'Rasio P/E (TTM)',
      rawValue: snap?.peRatio ?? null,
      formatted: snap?.peRatio != null ? `${snap.peRatio.toFixed(2)}x` : '',
      assessment:
        snap?.peRatio == null
          ? 'unverified'
          : snap.peRatio > 0 && snap.peRatio <= 15
            ? 'strong'
            : snap.peRatio > 0 && snap.peRatio <= 25
              ? 'moderate'
              : 'caution',
      fallbackNoteEn: 'How much investors pay per Rp 1 of annual trailing earnings.',
      fallbackNoteId: 'Berapa Rupiah yang dibayar investor untuk setiap Rp 1 laba tahunan.',
    },
    {
      key: 'pbv',
      labelEn: 'P/BV (FQ)',
      labelId: 'Rasio P/BV (FQ)',
      rawValue: snap?.pbv ?? null,
      formatted: snap?.pbv != null ? `${snap.pbv.toFixed(2)}x` : '',
      assessment:
        snap?.pbv == null
          ? 'unverified'
          : snap.pbv > 0 && snap.pbv <= 2
            ? 'strong'
            : snap.pbv <= 4
              ? 'moderate'
              : 'caution',
      fallbackNoteEn: 'Share price compared with net book value per share.',
      fallbackNoteId: 'Harga saham dibandingkan dengan nilai buku bersih per lembar.',
    },
    {
      key: 'roe',
      labelEn: 'ROE',
      labelId: 'ROE',
      rawValue: snap?.roe ?? null,
      formatted: snap?.roe != null ? `${snap.roe.toFixed(2)}%` : '',
      assessment:
        snap?.roe == null
          ? 'unverified'
          : snap.roe >= 15
            ? 'strong'
            : snap.roe >= 8
              ? 'moderate'
              : 'caution',
      fallbackNoteEn: 'Profitability generated for each Rp 100 of shareholders’ equity.',
      fallbackNoteId: 'Laba bersih yang dihasilkan dari setiap Rp 100 ekuitas pemegang saham.',
    },
    {
      key: 'der',
      labelEn: 'DER (Debt/Equity)',
      labelId: 'DER (Utang/Ekuitas)',
      rawValue: snap?.der ?? null,
      formatted: snap?.der != null ? `${snap.der.toFixed(2)}x` : '',
      assessment:
        snap?.der == null
          ? 'unverified'
          : snap.der <= 1
            ? 'strong'
            : snap.der <= 2
              ? 'moderate'
              : 'caution',
      fallbackNoteEn: 'Total debt relative to equity; interpret alongside sector norms.',
      fallbackNoteId: 'Total utang dibanding ekuitas; baca sesuai karakteristik sektor.',
    },
    {
      key: 'dividend_yield',
      labelEn: 'Dividend Yield',
      labelId: 'Yield Dividen',
      rawValue: snap?.dividendYield ?? null,
      formatted: snap?.dividendYield != null ? `${snap.dividendYield.toFixed(2)}%` : '',
      assessment:
        snap?.dividendYield == null
          ? 'unverified'
          : snap.dividendYield >= 4
            ? 'strong'
            : snap.dividendYield > 0
              ? 'moderate'
              : 'caution',
      fallbackNoteEn: 'Annual cash dividend expressed as a percentage of share price.',
      fallbackNoteId: 'Dividen tunai tahunan dibandingkan harga saham saat ini.',
    },
    {
      key: 'revenue_growth',
      labelEn: 'Revenue Growth (YoY)',
      labelId: 'Pertumbuhan Pendapatan (YoY)',
      rawValue: snap?.revenueGrowth ?? null,
      formatted: snap?.revenueGrowth != null ? `${snap.revenueGrowth >= 0 ? '+' : ''}${snap.revenueGrowth.toFixed(2)}%` : '',
      assessment:
        snap?.revenueGrowth == null
          ? 'unverified'
          : snap.revenueGrowth >= 10
            ? 'strong'
            : snap.revenueGrowth >= 0
              ? 'moderate'
              : 'caution',
      fallbackNoteEn: 'Year-over-year trailing revenue expansion rate.',
      fallbackNoteId: 'Laju pertumbuhan pendapatan tahunan (YoY).',
    },
    {
      key: 'net_profit_trend',
      labelEn: 'Net Profit (TTM) & EPS YoY',
      labelId: 'Laba Bersih (TTM) & EPS YoY',
      rawValue: snap?.netIncome ?? snap?.epsGrowth ?? null,
      formatted:
        snap?.netIncome != null
          ? `${formatNetIncomeIdr(snap.netIncome)}${snap.epsGrowth != null ? ` (${snap.epsGrowth >= 0 ? '+' : ''}${snap.epsGrowth.toFixed(1)}% EPS)` : ''}`
          : snap?.epsGrowth != null
            ? `${snap.epsGrowth >= 0 ? '+' : ''}${snap.epsGrowth.toFixed(2)}% EPS YoY`
            : '',
      assessment:
        snap?.epsGrowth == null && snap?.netIncome == null
          ? 'unverified'
          : (snap.epsGrowth ?? 0) >= 8
            ? 'strong'
            : (snap.netIncome ?? 0) > 0 && (snap.epsGrowth ?? 0) >= 0
              ? 'moderate'
              : 'caution',
      fallbackNoteEn: 'Trailing 12-month bottom-line profit and diluted EPS momentum.',
      fallbackNoteId: 'Laba bersih 12 bulan terakhir dan pertumbuhan EPS terdilusi.',
    },
  ];

  return defs.map((d) => {
    const verified = d.rawValue !== null && d.formatted !== '';
    return {
      key: d.key,
      label: lang === 'id' ? d.labelId : d.labelEn,
      value: verified ? d.formatted : notVerified,
      verified,
      asOf: verified ? asOf : '',
      sourceName: verified ? sourceName : '',
      tutorNote:
        tutorNotesByKey[d.key] ||
        (lang === 'id' ? d.fallbackNoteId : d.fallbackNoteEn),
      assessment: verified ? d.assessment : 'unverified',
    };
  });
}

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

  app.disable('x-powered-by');
  const smallJson = express.json({ limit: '100kb' });
  const chartAnalystJson = express.json({ limit: '4mb' });
  app.use((req, res, next) => {
    if (req.path === '/api/chart-analyst') {
      chartAnalystJson(req, res, next);
      return;
    }
    smallJson(req, res, next);
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, mode: 'local_free' });
  });

  // 0. Local Ollama Status Probe ($0 free local AI runtime)
  app.post('/api/ollama/status', async (req: Request, res: Response) => {
    const status = await probeOllamaStatus(req.body?.baseUrl);
    res.json(status);
  });

  // 1. Live Chart Intelligence (Free public TradingView Scanner + Yahoo Finance + Google News RSS + optional Ollama)
  app.post('/api/chart-intel', async (req: Request, res: Response) => {
    const ticker = parseTicker(req.body?.ticker);
    const language = parseLanguage(req.body?.language);
    if (!ticker) {
      res.status(400).json({ error: 'invalid_ticker', message: 'Valid IDX ticker required.' });
      return;
    }
    try {
      const [snapshot, news, tech] = await Promise.all([
        fetchIdxSnapshot(ticker),
        fetchIdxNews(ticker, language),
        fetchIdxTechnicalLevels(ticker),
      ]);

      const sources = buildGroundingSources(ticker, news);
      const liveContext = buildLiveContextBlock(snapshot, news, tech);

      const { systemInstruction, userPrompt } = buildChartIntelPrompt(ticker, language, liveContext);
      const preferBrowser = req.body?.preferBrowserOllama === true;
      const ollamaJob: OllamaClientJob = {
        kind: 'chart_intel',
        systemInstruction,
        userPrompt,
        schema: CHART_INTEL_SCHEMA,
      };

      const sendFallback = (includeJob: boolean) => {
        const priceNote = snapshot?.close != null
          ? (language === 'id'
              ? `Penutupan terakhir tercatat Rp ${snapshot.close.toLocaleString('id-ID')} (${snapshot.changePct != null ? `${snapshot.changePct >= 0 ? '+' : ''}${snapshot.changePct.toFixed(2)}%` : '—'}) dari TradingView IDX Scanner. Verifikasi order book live di Stockbit.`
              : `Last recorded close Rp ${snapshot.close.toLocaleString('id-ID')} (${snapshot.changePct != null ? `${snapshot.changePct >= 0 ? '+' : ''}${snapshot.changePct.toFixed(2)}%` : '—'}) from TradingView IDX Scanner. Cross-check live order book in Stockbit.`)
          : (language === 'id'
              ? 'Verifikasi harga live dan order book langsung di Stockbit.'
              : 'Cross-check live price and order book inside Stockbit.');

        res.json({
          ticker,
          summary: priceNote,
          lastQuotedNote: priceNote,
          headlines: news.slice(0, 5).map((n) => ({
            title: n.title,
            summary: n.publisher,
            category: 'headline' as const,
            date: n.publishedAt,
          })),
          catalysts: snapshot?.rsi14 != null
            ? [
                language === 'id'
                  ? `RSI(14) berada di ${snapshot.rsi14.toFixed(1)} · SMA20: Rp ${Math.round(snapshot.sma20 ?? 0).toLocaleString('id-ID')} · SMA200: Rp ${Math.round(snapshot.sma200 ?? 0).toLocaleString('id-ID')}`
                  : `RSI(14) at ${snapshot.rsi14.toFixed(1)} · SMA20: Rp ${Math.round(snapshot.sma20 ?? 0).toLocaleString('id-ID')} · SMA200: Rp ${Math.round(snapshot.sma200 ?? 0).toLocaleString('id-ID')}`,
              ]
            : [],
          upcomingCorporateActions: [
            language === 'id'
              ? 'Cek jadwal dividen & rilis laporan keuangan terbaru di Stockbit Calendar atau IDX Keterbukaan Informasi.'
              : 'Verify upcoming dividend dates and earnings releases in Stockbit Calendar or IDX disclosures.',
          ],
          supportResistance: {
            supportLevels: (tech?.supportLevels || []).map((v) => `Rp ${v.toLocaleString('id-ID')}`),
            resistanceLevels: (tech?.resistanceLevels || []).map((v) => `Rp ${v.toLocaleString('id-ID')}`),
            context: language === 'id'
              ? 'Dihitung dari rentang harga harian 3 bulan terakhir (Yahoo Finance).'
              : 'Derived from the trailing 3-month daily price range (Yahoo Finance).',
          },
          sources,
          sourceMode: 'quantitative_fallback' satisfies DataSourceMode,
          fetchedAt: new Date().toISOString(),
          ...(includeJob ? { _ollamaJob: ollamaJob } : {}),
        });
      };

      if (preferBrowser) {
        sendFallback(true);
        return;
      }

      try {
        const data = await runLocalOllamaJson<
          Omit<ChartIntelResponse, 'ticker' | 'sources' | 'sourceMode' | 'fetchedAt'>
        >({
          systemInstruction,
          userPrompt,
          schema: CHART_INTEL_SCHEMA,
          baseUrl: req.body?.ollamaBaseUrl,
          model: req.body?.ollamaModel,
          timeoutMs: 18_000,
        });

        res.json({
          ticker,
          ...data,
          sources,
          sourceMode: 'ai' satisfies DataSourceMode,
          fetchedAt: new Date().toISOString(),
        });
      } catch {
        sendFallback(false);
      }
    } catch (err) {
      handleApiError(res, err);
    }
  });

  // 2. Stock Fundamentals (Authoritative TradingView Scanner Metrics + optional local Ollama commentary)
  app.post('/api/fundamentals', async (req: Request, res: Response) => {
    const ticker = parseTicker(req.body?.ticker);
    const language = parseLanguage(req.body?.language);
    if (!ticker) {
      res.status(400).json({ error: 'invalid_ticker', message: 'Valid IDX ticker required.' });
      return;
    }
    try {
      const [snapshot, news] = await Promise.all([
        fetchIdxSnapshot(ticker),
        fetchIdxNews(ticker, language),
      ]);

      if (!snapshot) {
        res.status(404).json({
          error: 'ticker_not_found',
          message: `IDX symbol ${ticker} was not found in the market scanner.`,
        });
        return;
      }

      const sources = buildGroundingSources(ticker, news);
      const liveContext = buildLiveContextBlock(snapshot, news, null);

      let overview =
        language === 'id'
          ? `${snapshot.companyName} (${snapshot.yahooTicker}) bergerak di sektor ${snapshot.sector}.`
          : `${snapshot.companyName} (${snapshot.yahooTicker}) operates in the ${snapshot.sector} sector.`;
      let sectorLens =
        language === 'id'
          ? 'Bandingkan rasio P/E, P/BV, ROE, dan DER dengan emiten sejenis di sektor yang sama.'
          : 'Compare P/E, P/BV, ROE, and DER against direct peers in the same IDX sector.';
      let tutorNotesByKey: Partial<Record<string, string>> = {};
      let redFlags: string[] = [];
      let watchlistPoints: string[] = [];
      let sourceMode: DataSourceMode = 'quantitative_fallback';

      const { systemInstruction, userPrompt } = buildFundamentalsCommentaryPrompt(ticker, language, liveContext);
      const preferBrowser = req.body?.preferBrowserOllama === true;
      const ollamaJob: OllamaClientJob = {
        kind: 'fundamentals',
        systemInstruction,
        userPrompt,
        schema: FUNDAMENTALS_COMMENTARY_SCHEMA,
      };

      if (preferBrowser) {
        watchlistPoints = [
          language === 'id'
            ? 'Pantau laporan keuangan kuartalan terbaru dan keterbukaan informasi resmi BEI.'
            : 'Monitor the next quarterly financial report and official IDX disclosures.',
        ];
      } else {
        try {
          const data = await runLocalOllamaJson<{
            overview: string;
            sectorLens: string;
            tutorNotesByKey: Record<string, string>;
            redFlags: string[];
            watchlistPoints: string[];
          }>({
            systemInstruction,
            userPrompt,
            schema: FUNDAMENTALS_COMMENTARY_SCHEMA,
            baseUrl: req.body?.ollamaBaseUrl,
            model: req.body?.ollamaModel,
            timeoutMs: 22_000,
          });
          overview = data.overview || overview;
          sectorLens = data.sectorLens || sectorLens;
          tutorNotesByKey = data.tutorNotesByKey || {};
          redFlags = Array.isArray(data.redFlags) ? data.redFlags : [];
          watchlistPoints = Array.isArray(data.watchlistPoints) ? data.watchlistPoints : [];
          sourceMode = 'ai';
        } catch {
          watchlistPoints = [
            language === 'id'
              ? 'Pantau laporan keuangan kuartalan terbaru dan keterbukaan informasi resmi BEI.'
              : 'Monitor the next quarterly financial report and official IDX disclosures.',
          ];
        }
      }

      const metrics = buildAuthoritativeMetrics(snapshot, language, tutorNotesByKey);

      res.json({
        ticker,
        companyName: snapshot.companyName,
        sector: snapshot.sector,
        overview,
        metrics,
        sectorLens,
        redFlags,
        watchlistPoints,
        sources,
        sourceMode,
        fetchedAt: new Date().toISOString(),
        ...(preferBrowser ? { _ollamaJob: ollamaJob } : {}),
      });
    } catch (err) {
      handleApiError(res, err);
    }
  });

  // 3. Individual AI Trading Brain (A, B, or C) with Ollama + quantitative fallback
  app.post('/api/brains/analyze', async (req: Request, res: Response) => {
    const ticker = parseTicker(req.body?.ticker);
    const language = parseLanguage(req.body?.language);
    const brainId = req.body?.brainId as BrainId;
    const mode = req.body?.mode === 'qa' ? 'qa' : 'briefing';
    const question = sanitizeShortText(req.body?.question, 400);

    if (!ticker) {
      res.status(400).json({ error: 'invalid_ticker', message: 'Valid IDX ticker required.' });
      return;
    }
    if (!VALID_BRAINS.includes(brainId)) {
      res.status(400).json({ error: 'invalid_brain', message: 'Valid brainId (brain_a, brain_b, brain_c) required.' });
      return;
    }

    try {
      const [snapshot, news, tech] = await Promise.all([
        fetchIdxSnapshot(ticker),
        fetchIdxNews(ticker, language),
        fetchIdxTechnicalLevels(ticker),
      ]);
      const liveContext = buildLiveContextBlock(snapshot, news, tech);
      const sources = buildGroundingSources(ticker, news);
      const brainName = getBrainName(brainId, language);

      const { systemInstruction, userPrompt } = buildBrainPrompt({
        brainId,
        ticker,
        lang: language,
        mode,
        question,
        liveContext,
      });
      const preferBrowser = req.body?.preferBrowserOllama === true;
      const ollamaJob: OllamaClientJob = {
        kind: 'brain_analyze',
        systemInstruction,
        userPrompt,
        schema: BRAIN_SCHEMA,
      };

      const sendFallback = (includeJob: boolean) => {
        const fallback = buildQuantitativeBrainAnalysis({
          brainId,
          brainName,
          ticker,
          lang: language,
          snapshot,
          tech,
        });
        res.json({
          ...fallback,
          sources,
          fetchedAt: new Date().toISOString(),
          ...(includeJob ? { _ollamaJob: ollamaJob } : {}),
        });
      };

      if (preferBrowser) {
        sendFallback(true);
        return;
      }

      try {
        const data = await runLocalOllamaJson<
          Omit<BrainAnalysis, 'brainId' | 'brainName' | 'sources' | 'sourceMode' | 'fetchedAt'>
        >({
          systemInstruction,
          userPrompt,
          schema: BRAIN_SCHEMA,
          baseUrl: req.body?.ollamaBaseUrl,
          model: req.body?.ollamaModel,
          timeoutMs: 25_000,
        });
        res.json({
          brainId,
          brainName,
          ...data,
          sources,
          sourceMode: 'ai' satisfies DataSourceMode,
          fetchedAt: new Date().toISOString(),
        });
      } catch {
        sendFallback(false);
      }
    } catch (err) {
      handleApiError(res, err);
    }
  });

  // 4. Consensus & Disagreement Synthesis across Brains A, B, C
  app.post('/api/brains/consensus', async (req: Request, res: Response) => {
    const ticker = parseTicker(req.body?.ticker);
    const language = parseLanguage(req.body?.language);
    const rawSummaries = Array.isArray(req.body?.summaries) ? req.body.summaries : [];

    if (!ticker || rawSummaries.length < 2) {
      res.status(400).json({ error: 'invalid_request', message: 'Ticker and at least 2 brain summaries required.' });
      return;
    }

    const sanitized = rawSummaries.slice(0, 3).map((s: Record<string, unknown>) => ({
      brainName: sanitizeShortText(s?.brainName, 80),
      stance: sanitizeShortText(s?.stance, 30),
      headline: sanitizeShortText(s?.headline, 200),
      thesis: sanitizeShortText(s?.thesis, 500),
      dataToChangeMind: sanitizeShortText(s?.dataToChangeMind, 250),
    }));

    const { systemInstruction, userPrompt } = buildConsensusPrompt(ticker, language, sanitized);
    const preferBrowser = req.body?.preferBrowserOllama === true;
    if (preferBrowser) {
      const ollamaJob: OllamaClientJob = {
        kind: 'brains_consensus',
        systemInstruction,
        userPrompt,
        schema: CONSENSUS_SCHEMA,
      };
      res.json({
        ...buildQuantitativeConsensus(ticker, language, sanitized),
        _ollamaJob: ollamaJob,
      });
      return;
    }

    try {
      const data = await runLocalOllamaJson<Omit<ConsensusSummary, 'sourceMode'>>({
        systemInstruction,
        userPrompt,
        schema: CONSENSUS_SCHEMA,
        baseUrl: req.body?.ollamaBaseUrl,
        model: req.body?.ollamaModel,
        timeoutMs: 20_000,
      });
      res.json({
        ...data,
        sourceMode: 'ai' satisfies DataSourceMode,
      });
    } catch {
      res.json(buildQuantitativeConsensus(ticker, language, sanitized));
    }
  });

  // 5. Coach Me Interactive Lesson + Practice Question
  app.post('/api/coach/lesson', async (req: Request, res: Response) => {
    const ticker = parseTicker(req.body?.ticker);
    const language = parseLanguage(req.body?.language);
    const topic = sanitizeShortText(req.body?.topic, 120) || 'RSI (Relative Strength Index)';
    const customQuestion = sanitizeShortText(req.body?.customQuestion, 300);

    if (!ticker) {
      res.status(400).json({ error: 'invalid_ticker', message: 'Valid IDX ticker required.' });
      return;
    }

    try {
      const [snapshot, tech] = await Promise.all([
        fetchIdxSnapshot(ticker),
        fetchIdxTechnicalLevels(ticker),
      ]);
      const liveContext = buildLiveContextBlock(snapshot, [], tech);
      const sources = buildGroundingSources(ticker, []);

      const { systemInstruction, userPrompt } = buildCoachLessonPrompt(
        ticker,
        language,
        topic,
        liveContext,
        customQuestion
      );
      const preferBrowser = req.body?.preferBrowserOllama === true;
      if (preferBrowser) {
        const ollamaJob: OllamaClientJob = {
          kind: 'coach_lesson',
          systemInstruction,
          userPrompt,
          schema: COACH_LESSON_SCHEMA,
        };
        const fallback = buildFallbackCoachLesson(ticker, language, topic);
        res.json({
          ...fallback,
          sources,
          fetchedAt: new Date().toISOString(),
          _ollamaJob: ollamaJob,
        });
        return;
      }

      try {
        const data = await runLocalOllamaJson<
          Omit<CoachLessonResponse, 'sources' | 'sourceMode' | 'fetchedAt'>
        >({
          systemInstruction,
          userPrompt,
          schema: COACH_LESSON_SCHEMA,
          baseUrl: req.body?.ollamaBaseUrl,
          model: req.body?.ollamaModel,
          timeoutMs: 22_000,
        });
        res.json({
          ...data,
          sources,
          sourceMode: 'ai' satisfies DataSourceMode,
          fetchedAt: new Date().toISOString(),
        });
      } catch {
        const fallback = buildFallbackCoachLesson(ticker, language, topic);
        res.json({
          ...fallback,
          sources,
          fetchedAt: new Date().toISOString(),
        });
      }
    } catch (err) {
      handleApiError(res, err);
    }
  });

  // 6. Coach Me Answer Grading (with strict correctIndex bounds validation)
  app.post('/api/coach/grade', async (req: Request, res: Response) => {
    const ticker = parseTicker(req.body?.ticker);
    const language = parseLanguage(req.body?.language);
    const topic = sanitizeShortText(req.body?.topic, 120);
    const question = sanitizeShortText(req.body?.question, 500);
    const options = Array.isArray(req.body?.options)
      ? req.body.options.slice(0, 6).map((o: unknown) => sanitizeShortText(o, 250))
      : [];
    const correctIndex = Number(req.body?.correctIndex);
    const selectedIndex = Number(req.body?.selectedIndex);
    const reasoning = sanitizeShortText(req.body?.reasoning, 400);

    if (
      !ticker ||
      !question ||
      options.length < 2 ||
      !Number.isInteger(correctIndex) ||
      correctIndex < 0 ||
      correctIndex >= options.length ||
      !Number.isInteger(selectedIndex) ||
      selectedIndex < 0 ||
      selectedIndex >= options.length
    ) {
      res.status(400).json({ error: 'invalid_request', message: 'Valid practice answer payload required.' });
      return;
    }

    const { systemInstruction, userPrompt } = buildCoachGradePrompt({
      ticker,
      lang: language,
      topic,
      question,
      options,
      correctIndex,
      selectedIndex,
      reasoning,
    });
    const preferBrowser = req.body?.preferBrowserOllama === true;
    if (preferBrowser) {
      const ollamaJob: OllamaClientJob = {
        kind: 'coach_grade',
        systemInstruction,
        userPrompt,
        schema: COACH_GRADE_SCHEMA,
      };
      res.json({
        ...buildFallbackCoachGrade({ lang: language, correctIndex, selectedIndex }),
        _ollamaJob: ollamaJob,
      });
      return;
    }

    try {
      const data = await runLocalOllamaJson<Omit<CoachGradeResponse, 'sourceMode'>>({
        systemInstruction,
        userPrompt,
        schema: COACH_GRADE_SCHEMA,
        baseUrl: req.body?.ollamaBaseUrl,
        model: req.body?.ollamaModel,
        timeoutMs: 18_000,
      });
      res.json({
        ...data,
        sourceMode: 'ai' satisfies DataSourceMode,
      });
    } catch {
      res.json(buildFallbackCoachGrade({ lang: language, correctIndex, selectedIndex }));
    }
  });

  // 7. Watchlist Batch Live Quotes, Fundamentals, Technicals & Sparklines
  app.post('/api/watchlist', async (req: Request, res: Response) => {
    const rawSymbols: unknown[] = Array.isArray(req.body?.symbols) ? req.body.symbols : [];
    const cleaned: string[] = Array.from(
      new Set<string>(
        rawSymbols
          .map((s) => parseTicker(s))
          .filter((s): s is string => s !== null)
      )
    ).slice(0, 30);

    if (cleaned.length === 0) {
      res.json({ items: [], fetchedAt: new Date().toISOString(), missingSymbols: [] });
      return;
    }

    try {
      const snapshots = await fetchIdxSnapshotsBatch(cleaned);
      const foundSet = new Set(snapshots.map((s) => s.symbol));
      const missingSymbols = cleaned.filter((sym) => !foundSet.has(sym));

      const sparkMap = new Map<string, number[]>();
      await Promise.all(
        snapshots.slice(0, 20).map(async (snap) => {
          const tech = await fetchIdxTechnicalLevels(snap.symbol);
          if (tech?.recentCloses?.length) {
            sparkMap.set(snap.symbol, tech.recentCloses);
          }
        })
      );

      const items: WatchlistStockItem[] = snapshots.map((s) => ({
        symbol: s.symbol,
        yahooTicker: s.yahooTicker,
        tradingViewSymbol: s.tradingViewSymbol,
        companyName: s.companyName,
        sector: s.sector,
        close: s.close,
        changePct: s.changePct,
        changeAbs: s.changeAbs,
        volume: s.volume,
        marketCap: s.marketCap,
        peRatio: s.peRatio,
        pbv: s.pbv,
        roe: s.roe,
        der: s.der,
        dividendYield: s.dividendYield,
        revenueGrowth: s.revenueGrowth,
        epsGrowth: s.epsGrowth,
        rsi14: s.rsi14,
        sma20: s.sma20,
        sma50: s.sma50,
        sma200: s.sma200,
        high52w: s.high52w,
        low52w: s.low52w,
        sparkline: sparkMap.get(s.symbol) || [],
        fetchedAt: s.fetchedAt,
      }));

      res.json({
        items,
        fetchedAt: new Date().toISOString(),
        missingSymbols,
      });
    } catch (err) {
      handleApiError(res, err);
    }
  });

  // 8. Live OHLCV Candlestick Data + EMA 20/50/200 + ATR(14) + Swings + Volume Spikes + Patterns
  app.post('/api/ohlcv', async (req: Request, res: Response) => {
    const ticker = parseTicker(req.body?.ticker);
    const timeframe = parseTimeframe(req.body?.timeframe);
    if (!ticker) {
      res.status(400).json({ error: 'invalid_ticker', message: 'Valid IDX ticker required.' });
      return;
    }
    try {
      const { candles: allCandles, prevClose, fetchedAt } = await fetchIdxOhlcv(ticker, timeframe);
      if (allCandles.length === 0) {
        res.status(404).json({ error: 'no_data', message: `No OHLCV data available for ${ticker}.JK.` });
        return;
      }

      const fullCloses = allCandles.map((c) => c.close);
      const fullEma20 = computeEma(fullCloses, 20);
      const fullEma50 = computeEma(fullCloses, 50);
      const fullEma200 = computeEma(fullCloses, 200);
      const atr14 = computeAtr14(allCandles, 14);

      const displayLimit = 160;
      const startIdx = Math.max(0, allCandles.length - displayLimit);
      const candles = allCandles.slice(startIdx);
      const emaSeries = {
        ema20: fullEma20.slice(startIdx),
        ema50: fullEma50.slice(startIdx),
        ema200: fullEma200.slice(startIdx),
      };

      const { swingHighs, swingLows } = detectSwingPoints(candles, 3, 6);
      const volumeSpikes = detectVolumeSpikes(candles, 1.5, 20, 8);
      const detectedPatterns = detectCandlePatterns(candles, 12);

      const lastPrice = candles[candles.length - 1]?.close ?? null;
      const refPrev = candles.length >= 2 ? candles[candles.length - 2].close : prevClose;
      const changePct =
        lastPrice !== null && refPrev !== null && refPrev > 0
          ? Number((((lastPrice - refPrev) / refPrev) * 100).toFixed(2))
          : null;

      const payload: OhlcvResponse = {
        ticker,
        yahooTicker: `${ticker}.JK`,
        timeframe,
        candles,
        emaSeries,
        latestEmas: {
          ema20: latestValue(fullEma20),
          ema50: latestValue(fullEma50),
          ema200: latestValue(fullEma200),
        },
        atr14,
        swingHighs,
        swingLows,
        volumeSpikes,
        detectedPatterns,
        lastPrice,
        prevClose: refPrev,
        changePct,
        fetchedAt,
      };
      res.json(payload);
    } catch (err) {
      handleApiError(res, err);
    }
  });

  // 8b. Multi-Timeframe Alignment Strip (15m / 1H / 4H / 1D) for Intermediate & Expert traders
  app.post('/api/mtf-bias', async (req: Request, res: Response) => {
    const ticker = parseTicker(req.body?.ticker);
    if (!ticker) {
      res.status(400).json({ error: 'invalid_ticker', message: 'Valid IDX ticker required.' });
      return;
    }
    const targetTfs: ChartTimeframe[] = ['15', '60', '240', 'D'];
    try {
      const results = await Promise.all(
        targetTfs.map(async (tf): Promise<MultiTimeframeBiasItem> => {
          try {
            const fetched = await fetchIdxOhlcv(ticker, tf);
            return {
              timeframe: tf,
              regime: classifyTrendBias(fetched.candles),
              lastClose: fetched.candles[fetched.candles.length - 1]?.close ?? null,
            };
          } catch {
            return { timeframe: tf, regime: 'sideways', lastClose: null };
          }
        })
      );
      res.json({ ticker, items: results, fetchedAt: new Date().toISOString() });
    } catch (err) {
      handleApiError(res, err);
    }
  });

  // 9. Chart Analyst AI Agent (local Ollama + optional image snapshot + quantitative fallback)
  app.post('/api/chart-analyst', async (req: Request, res: Response) => {
    const ticker = parseTicker(req.body?.ticker);
    const timeframe = parseTimeframe(req.body?.timeframe);
    const language = parseLanguage(req.body?.language);
    if (!ticker) {
      res.status(400).json({ error: 'invalid_ticker', message: 'Valid IDX ticker required.' });
      return;
    }

    const sanitizedCandles = sanitizeOhlcvCandles(req.body?.candles, 100);
    const snapshotBase64 = isValidPngBase64(req.body?.snapshotBase64, 2 * 1024 * 1024);

    try {
      let candles = sanitizedCandles;
      let latestEmas = {
        ema20: typeof req.body?.emas?.ema20 === 'number' && Number.isFinite(req.body.emas.ema20) ? req.body.emas.ema20 : null,
        ema50: typeof req.body?.emas?.ema50 === 'number' && Number.isFinite(req.body.emas.ema50) ? req.body.emas.ema50 : null,
        ema200: typeof req.body?.emas?.ema200 === 'number' && Number.isFinite(req.body.emas.ema200) ? req.body.emas.ema200 : null,
      };

      if (candles.length < 15) {
        const fetched = await fetchIdxOhlcv(ticker, timeframe);
        const closes = fetched.candles.map((c) => c.close);
        latestEmas = {
          ema20: latestValue(computeEma(closes, 20)),
          ema50: latestValue(computeEma(closes, 50)),
          ema200: latestValue(computeEma(closes, 200)),
        };
        candles = fetched.candles.slice(-80);
      }

      if (candles.length < 5) {
        res.status(404).json({ error: 'no_data', message: `Not enough OHLCV candles for ${ticker}.JK.` });
        return;
      }

      const { swingHighs, swingLows } = detectSwingPoints(candles, 3, 6);
      const volumeSpikes = detectVolumeSpikes(candles, 1.5, 20, 6);
      const patterns = detectCandlePatterns(candles, 12);

      const firstBar = candles[0];
      const lastBar = candles[candles.length - 1];
      const highOfWindow = Math.max(...candles.map((c) => c.high));
      const lowOfWindow = Math.min(...candles.map((c) => c.low));
      const avgVol = Math.round(candles.reduce((acc, c) => acc + c.volume, 0) / candles.length);

      const fmtDate = (unixSec: number) => new Date(unixSec * 1000).toISOString().slice(0, 16).replace('T', ' ');
      const compactCandles = candles
        .slice(-70)
        .map((c) => `${fmtDate(c.time)}|O:${Math.round(c.open)} H:${Math.round(c.high)} L:${Math.round(c.low)} C:${Math.round(c.close)} V:${c.volume}`)
        .join('\n');

      const tfLabel = formatTimeframeLabel(timeframe);
      const candleSummaryText = [
        `TIMEFRAME: ${tfLabel} | CANDLES PROVIDED: ${candles.length} (${fmtDate(firstBar.time)} to ${fmtDate(lastBar.time)})`,
        `WINDOW RANGE: Low Rp ${Math.round(lowOfWindow).toLocaleString('id-ID')} – High Rp ${Math.round(highOfWindow).toLocaleString('id-ID')} | Last Close: Rp ${Math.round(lastBar.close).toLocaleString('id-ID')} | Avg Vol: ${avgVol.toLocaleString('id-ID')}`,
        `MOVING AVERAGES: EMA20=${latestEmas.ema20 !== null ? Math.round(latestEmas.ema20) : 'insufficient bars'}, EMA50=${latestEmas.ema50 !== null ? Math.round(latestEmas.ema50) : 'insufficient bars'}, EMA200=${latestEmas.ema200 !== null ? Math.round(latestEmas.ema200) : 'insufficient bars'}`,
        `SWING HIGHS: ${swingHighs.map((s) => `Rp ${Math.round(s.price)} (${fmtDate(s.time)})`).join(', ') || 'None detected'}`,
        `SWING LOWS: ${swingLows.map((s) => `Rp ${Math.round(s.price)} (${fmtDate(s.time)})`).join(', ') || 'None detected'}`,
        `VOLUME SPIKES (>=1.5x 20-bar avg): ${volumeSpikes.map((v) => `${fmtDate(v.time)} ${v.ratio}x (${v.direction})`).join(', ') || 'None'}`,
        `RECENT DETECTED CANDLE PATTERNS: ${patterns.map((p) => `${p.pattern} at Rp ${Math.round(p.price)} (${fmtDate(p.time)}, volConfirmed=${p.volumeConfirmed})`).join('; ') || 'None'}`,
        `RECENT OHLCV (up to 70 bars):\n${compactCandles}`,
      ].join('\n');

      const { systemInstruction, userPrompt } = buildChartAnalystPrompt({
        ticker,
        timeframeLabel: tfLabel,
        lang: language,
        candleSummaryText,
        hasSnapshot: Boolean(snapshotBase64),
      });
      const preferBrowser = req.body?.preferBrowserOllama === true;
      if (preferBrowser) {
        const ollamaJob: OllamaClientJob = {
          kind: 'chart_analyst',
          systemInstruction,
          userPrompt,
          schema: CHART_ANALYST_SCHEMA,
          ...(snapshotBase64 ? { imageBase64: snapshotBase64 } : {}),
        };
        const fallback = buildQuantitativeChartAnalysis({
          ticker,
          timeframe,
          language,
          candles,
          latestEmas,
          swingHighs,
          swingLows,
          volumeSpikes,
          patterns,
        });
        res.json({
          ...fallback,
          _ollamaJob: ollamaJob,
        });
        return;
      }

      try {
        const data = await runLocalOllamaJson<
          Omit<ChartAnalystResponse, 'ticker' | 'timeframe' | 'language' | 'usedSnapshot' | 'sourceMode' | 'candleCountAnalyzed' | 'analyzedAt'>
        >({
          systemInstruction,
          userPrompt,
          schema: CHART_ANALYST_SCHEMA,
          baseUrl: req.body?.ollamaBaseUrl,
          model: req.body?.ollamaModel,
          imageBase64: snapshotBase64,
          timeoutMs: 25_000,
        });

        const normalizedZones = Array.isArray(data?.keyZones?.zones)
          ? data.keyZones.zones
              .filter(
                (z) =>
                  z &&
                  Number.isFinite(z.lowPrice) &&
                  Number.isFinite(z.highPrice) &&
                  z.lowPrice > 0 &&
                  z.highPrice > 0
              )
              .slice(0, 6)
              .map((z) => ({
                type: z.type,
                lowPrice: Math.round(Math.min(z.lowPrice, z.highPrice)),
                highPrice: Math.round(Math.max(z.lowPrice, z.highPrice)),
                label: sanitizeShortText(z.label, 80),
                strength: sanitizeShortText(z.strength, 80),
              }))
          : [];

        const response: ChartAnalystResponse = {
          ticker,
          timeframe,
          language,
          usedSnapshot: Boolean(snapshotBase64),
          sourceMode: 'ai',
          trendDirection: data.trendDirection,
          keyZones: {
            zones: normalizedZones,
            note: sanitizeShortText(data?.keyZones?.note, 260),
          },
          candleReaction: data.candleReaction,
          summary: data.summary,
          candleCountAnalyzed: candles.length,
          analyzedAt: new Date().toISOString(),
        };

        res.json(response);
      } catch {
        const fallback = buildQuantitativeChartAnalysis({
          ticker,
          timeframe,
          language,
          candles,
          latestEmas,
          swingHighs,
          swingLows,
          volumeSpikes,
          patterns,
        });
        res.json(fallback);
      }
    } catch (err) {
      handleApiError(res, err);
    }
  });

  const isBundledInDist =
    path.basename(__dirname) === 'dist' && fs.existsSync(path.join(__dirname, 'index.html'));
  const isProd = process.env.NODE_ENV === 'production' || isBundledInDist;
  const distPath = isBundledInDist ? __dirname : path.resolve(__dirname, 'dist');

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      plugins: [
        {
          name: 'disable-hmr-client-ws',
          transform(code: string, id: string) {
            if (id.replace(/\\/g, '/').includes('vite/dist/client/client.mjs')) {
              const patched = code.replace(
                /const transport = normalizeModuleRunnerTransport\(\(\(\) => \{[\s\S]*?\}\)\(\)\);/,
                'const transport = normalizeModuleRunnerTransport({ async connect() {}, async disconnect() {}, send() {} });'
              );
              if (patched !== code) {
                return { code: patched, map: null };
              }
            }
            return null;
          },
        },
      ],
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distPath)) {
    app.use((req: Request, res: Response, next) => {
      if (req.path === '/server.js' || req.path === '/server.js.map') {
        res.status(404).end();
        return;
      }
      next();
    });
    app.use(express.static(distPath));
    app.use((req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'not_found' });
        return;
      }
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    console.error(`Production build directory not found at ${distPath}`);
    app.use((req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'not_found' });
        return;
      }
      res.status(503).send('Production build not found. Run npm run build first.');
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`IDX Compass server listening on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
