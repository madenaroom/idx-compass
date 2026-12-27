import type {
  ChartAnalystZone,
  FundamentalMetricItem,
  OllamaClientJob,
  OllamaStatusResponse,
} from '../types/idx.ts';

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

/**
 * Normalizes and validates a user-provided Ollama URL for direct browser fetches.
 * Accepts http:// or https:// without embedded credentials and strips accidental
 * /api or /v1 suffixes if pasted from docs/tools.
 */
export function normalizeClientOllamaUrl(raw: string): {
  ok: boolean;
  baseUrl: string;
  isLoopback: boolean;
  error?: string;
} {
  const trimmed = (raw || '').trim();
  if (!trimmed) {
    return { ok: true, baseUrl: 'http://localhost:11434', isLoopback: true };
  }

  let withProto = trimmed;
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(withProto)) {
    if (
      /^localhost(?::\d+)?(?:\/|$)/i.test(withProto) ||
      /^127\.0\.0\.1(?::\d+)?(?:\/|$)/.test(withProto)
    ) {
      withProto = `http://${withProto}`;
    } else if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(withProto)) {
      return {
        ok: false,
        baseUrl: trimmed,
        isLoopback: false,
        error: 'Only http:// and https:// URLs are allowed',
      };
    } else {
      return {
        ok: false,
        baseUrl: trimmed,
        isLoopback: false,
        error: 'URL must start with http:// or https://',
      };
    }
  }

  let parsed: URL;
  try {
    parsed = new URL(withProto);
  } catch {
    return {
      ok: false,
      baseUrl: trimmed,
      isLoopback: false,
      error: 'Invalid URL format',
    };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return {
      ok: false,
      baseUrl: trimmed,
      isLoopback: false,
      error: 'Only http:// and https:// URLs are allowed',
    };
  }

  if (parsed.username || parsed.password) {
    return {
      ok: false,
      baseUrl: trimmed,
      isLoopback: false,
      error: 'Do not include credentials in the Ollama URL',
    };
  }

  // Strip common pasted API paths (/api/tags, /api/chat, /api, /v1/...) while preserving custom proxy prefixes
  let cleanedPath = parsed.pathname.replace(/\/+$/, '');
  cleanedPath = cleanedPath
    .replace(/\/api(?:\/(?:tags|chat|generate|version))?$/i, '')
    .replace(/\/v1(?:\/(?:models|chat\/completions))?$/i, '')
    .replace(/\/+$/, '');

  const isLoopback = LOOPBACK_HOSTS.has(parsed.hostname.toLowerCase());
  return {
    ok: true,
    baseUrl: `${parsed.origin}${cleanedPath}`,
    isLoopback,
  };
}

export function isLoopbackClientUrl(raw: string): boolean {
  return normalizeClientOllamaUrl(raw).isLoopback;
}

export function parseOllamaJsonFromText<T>(rawText: string | undefined): T {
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

export async function probeOllamaDirect(
  rawBaseUrl: string,
  timeoutMs = 4500
): Promise<OllamaStatusResponse> {
  const normalized = normalizeClientOllamaUrl(rawBaseUrl);
  if (!normalized.ok) {
    return {
      connected: false,
      baseUrl: normalized.baseUrl,
      models: [],
      errorKind: 'invalid_url',
      error: normalized.error || 'Invalid Ollama URL',
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(`${normalized.baseUrl}/api/tags`, {
      method: 'GET',
      signal: controller.signal,
    });
    if (!res.ok) {
      return {
        connected: false,
        baseUrl: normalized.baseUrl,
        models: [],
        connectionMode: 'browser_direct',
        errorKind: 'http_error',
        error: `HTTP ${res.status} from ${normalized.baseUrl}/api/tags`,
      };
    }

    const json = (await res.json()) as { models?: Array<{ name?: string; model?: string }> };
    const models = Array.isArray(json.models)
      ? json.models
          .map((m) => String(m?.name || m?.model || '').trim())
          .filter(Boolean)
      : [];

    return {
      connected: true,
      baseUrl: normalized.baseUrl,
      models,
      connectionMode: 'browser_direct',
    };
  } catch (err) {
    const isHttpsPage =
      typeof window !== 'undefined' && window.location?.protocol === 'https:';
    const isAborted = err instanceof DOMException && err.name === 'AbortError';
    const isMixedOrCors =
      !isAborted &&
      isHttpsPage &&
      (normalized.baseUrl.startsWith('http://') || !normalized.isLoopback);

    return {
      connected: false,
      baseUrl: normalized.baseUrl,
      models: [],
      connectionMode: 'browser_direct',
      errorKind: isMixedOrCors ? 'cors_or_blocked' : 'unreachable',
      error: isAborted
        ? 'Connection timed out reaching Ollama from your browser.'
        : isMixedOrCors
          ? 'Browser blocked or could not reach local Ollama. Enable OLLAMA_ORIGINS and allow local network access, or use an HTTPS tunnel.'
          : 'Could not reach Ollama from your browser. Make sure Ollama is running and CORS (OLLAMA_ORIGINS) allows this site.',
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function runBrowserOllamaJson<T>(params: {
  baseUrl: string;
  model: string;
  job: OllamaClientJob;
  signal?: AbortSignal;
  timeoutMs?: number;
}): Promise<T> {
  const normalized = normalizeClientOllamaUrl(params.baseUrl);
  if (!normalized.ok) {
    throw new Error(normalized.error || 'Invalid Ollama URL');
  }

  const model = (params.model || '').trim() || 'qwen2.5:7b';
  const timeoutMs = params.timeoutMs ?? 45_000;

  const controller = new AbortController();
  const onParentAbort = () => controller.abort();
  if (params.signal) {
    if (params.signal.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
    params.signal.addEventListener('abort', onParentAbort, { once: true });
  }
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const systemWithSchema = `${params.job.systemInstruction}\n\nRespond ONLY with a valid JSON object matching this schema (no markdown fences, no commentary):\n${JSON.stringify(params.job.schema)}`;

  const messages: Array<{ role: string; content: string; images?: string[] }> = [
    { role: 'system', content: systemWithSchema },
    {
      role: 'user',
      content: params.job.userPrompt,
      ...(params.job.imageBase64 ? { images: [params.job.imageBase64] } : {}),
    },
  ];

  try {
    const res = await fetch(`${normalized.baseUrl}/api/chat`, {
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
      throw new Error(`Ollama HTTP ${res.status}`);
    }

    const json = (await res.json()) as {
      message?: { content?: string };
      response?: string;
    };
    const rawText = json.message?.content ?? json.response ?? '';
    return parseOllamaJsonFromText<T>(rawText);
  } finally {
    clearTimeout(timer);
    if (params.signal) {
      params.signal.removeEventListener('abort', onParentAbort);
    }
  }
}

function asString(val: unknown, fallback = ''): string {
  return typeof val === 'string' && val.trim() ? val.trim() : fallback;
}

function asStringArray(val: unknown, fallback: string[] = []): string[] {
  if (!Array.isArray(val)) return fallback;
  const cleaned = val
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter(Boolean);
  return cleaned.length > 0 ? cleaned : fallback;
}

function sanitizeZones(raw: unknown): ChartAnalystZone[] {
  if (!Array.isArray(raw)) return [];
  const validTypes = new Set(['support', 'resistance', 'supply', 'demand']);
  return raw
    .filter(
      (z): z is Record<string, unknown> =>
        z !== null &&
        typeof z === 'object' &&
        validTypes.has(String((z as Record<string, unknown>).type)) &&
        typeof (z as Record<string, unknown>).lowPrice === 'number' &&
        typeof (z as Record<string, unknown>).highPrice === 'number' &&
        Number.isFinite((z as Record<string, unknown>).lowPrice) &&
        Number.isFinite((z as Record<string, unknown>).highPrice) &&
        ((z as Record<string, unknown>).lowPrice as number) > 0 &&
        ((z as Record<string, unknown>).highPrice as number) > 0
    )
    .slice(0, 6)
    .map((z) => {
      const a = z.lowPrice as number;
      const b = z.highPrice as number;
      return {
        type: z.type as ChartAnalystZone['type'],
        lowPrice: Math.round(Math.min(a, b)),
        highPrice: Math.round(Math.max(a, b)),
        label: asString(z.label, String(z.type)).slice(0, 80),
        strength: asString(z.strength, 'Medium').slice(0, 80),
      };
    });
}

/**
 * Safely merges direct browser Ollama JSON onto the server's quantitative baseline
 * so malformed model output never breaks the UI.
 */
export function mergeBrowserOllamaResult(
  job: OllamaClientJob,
  baseline: Record<string, unknown>,
  aiRaw: Record<string, unknown>
): Record<string, unknown> {
  if (job.kind === 'chart_intel') {
    const validCategories = new Set(['headline', 'catalyst', 'dividend', 'earnings', 'technical']);
    const rawHeadlines = Array.isArray(aiRaw.headlines) ? aiRaw.headlines : [];
    const headlines = rawHeadlines
      .filter((h): h is Record<string, unknown> => h !== null && typeof h === 'object')
      .slice(0, 6)
      .map((h) => ({
        title: asString(h.title),
        summary: asString(h.summary),
        category: validCategories.has(String(h.category)) ? String(h.category) : 'headline',
        date: asString(h.date),
      }))
      .filter((h) => h.title);

    const sr =
      aiRaw.supportResistance && typeof aiRaw.supportResistance === 'object'
        ? (aiRaw.supportResistance as Record<string, unknown>)
        : {};
    const baseSr =
      baseline.supportResistance && typeof baseline.supportResistance === 'object'
        ? (baseline.supportResistance as Record<string, unknown>)
        : {};

    return {
      ...baseline,
      summary: asString(aiRaw.summary, asString(baseline.summary)),
      lastQuotedNote: asString(aiRaw.lastQuotedNote, asString(baseline.lastQuotedNote)),
      headlines: headlines.length > 0 ? headlines : baseline.headlines,
      catalysts: asStringArray(aiRaw.catalysts, baseline.catalysts as string[]),
      upcomingCorporateActions: asStringArray(
        aiRaw.upcomingCorporateActions,
        baseline.upcomingCorporateActions as string[]
      ),
      supportResistance: {
        supportLevels: asStringArray(sr.supportLevels, (baseSr.supportLevels as string[]) || []),
        resistanceLevels: asStringArray(
          sr.resistanceLevels,
          (baseSr.resistanceLevels as string[]) || []
        ),
        context: asString(sr.context, asString(baseSr.context)),
      },
      sourceMode: 'ai',
    };
  }

  if (job.kind === 'fundamentals') {
    const notesObj =
      aiRaw.tutorNotesByKey && typeof aiRaw.tutorNotesByKey === 'object'
        ? (aiRaw.tutorNotesByKey as Record<string, unknown>)
        : {};
    const baseMetrics = Array.isArray(baseline.metrics)
      ? (baseline.metrics as FundamentalMetricItem[])
      : [];
    const metrics = baseMetrics.map((m) => ({
      ...m,
      tutorNote: asString(notesObj[m.key], m.tutorNote),
    }));

    return {
      ...baseline,
      overview: asString(aiRaw.overview, asString(baseline.overview)),
      sectorLens: asString(aiRaw.sectorLens, asString(baseline.sectorLens)),
      redFlags: asStringArray(aiRaw.redFlags, baseline.redFlags as string[]),
      watchlistPoints: asStringArray(aiRaw.watchlistPoints, baseline.watchlistPoints as string[]),
      metrics,
      sourceMode: 'ai',
    };
  }

  if (job.kind === 'brain_analyze') {
    const validStance = new Set(['bullish', 'neutral', 'bearish']);
    const stance = validStance.has(String(aiRaw.stance))
      ? String(aiRaw.stance)
      : asString(baseline.stance, 'neutral');
    return {
      ...baseline,
      stance,
      stanceLabel: asString(aiRaw.stanceLabel, asString(baseline.stanceLabel)),
      headline: asString(aiRaw.headline, asString(baseline.headline)),
      thesis: asString(aiRaw.thesis, asString(baseline.thesis)),
      keyMetricsCited: asStringArray(aiRaw.keyMetricsCited, baseline.keyMetricsCited as string[]),
      bullPoints: asStringArray(aiRaw.bullPoints, baseline.bullPoints as string[]),
      bearPoints: asStringArray(aiRaw.bearPoints, baseline.bearPoints as string[]),
      entryCondition: asString(aiRaw.entryCondition, asString(baseline.entryCondition)),
      invalidationTrigger: asString(
        aiRaw.invalidationTrigger,
        asString(baseline.invalidationTrigger)
      ),
      riskWarning: asString(aiRaw.riskWarning, asString(baseline.riskWarning)),
      dataToChangeMind: asString(aiRaw.dataToChangeMind, asString(baseline.dataToChangeMind)),
      sourceMode: 'ai',
    };
  }

  if (job.kind === 'brains_consensus') {
    return {
      ...baseline,
      overallTone: asString(aiRaw.overallTone, asString(baseline.overallTone)),
      agreements: asStringArray(aiRaw.agreements, baseline.agreements as string[]),
      clashes: asStringArray(aiRaw.clashes, baseline.clashes as string[]),
      pivotalDataPoint: asString(aiRaw.pivotalDataPoint, asString(baseline.pivotalDataPoint)),
      sourceMode: 'ai',
    };
  }

  if (job.kind === 'coach_lesson') {
    const rawPq =
      aiRaw.practiceQuestion && typeof aiRaw.practiceQuestion === 'object'
        ? (aiRaw.practiceQuestion as Record<string, unknown>)
        : null;
    const pqOptions = rawPq ? asStringArray(rawPq.options) : [];
    const pqIdx = rawPq ? Number(rawPq.correctIndex) : -1;
    const validPq =
      rawPq &&
      asString(rawPq.prompt) &&
      pqOptions.length >= 2 &&
      Number.isInteger(pqIdx) &&
      pqIdx >= 0 &&
      pqIdx < pqOptions.length;

    return {
      ...baseline,
      topic: asString(aiRaw.topic, asString(baseline.topic)),
      title: asString(aiRaw.title, asString(baseline.title)),
      simpleExplanation: asString(aiRaw.simpleExplanation, asString(baseline.simpleExplanation)),
      idxExample: asString(aiRaw.idxExample, asString(baseline.idxExample)),
      keyTakeaways: asStringArray(aiRaw.keyTakeaways, baseline.keyTakeaways as string[]),
      commonMistake: asString(aiRaw.commonMistake, asString(baseline.commonMistake)),
      practiceQuestion: validPq
        ? {
            prompt: asString(rawPq.prompt),
            options: pqOptions.slice(0, 4),
            correctIndex: pqIdx,
            hint: asString(rawPq.hint),
          }
        : baseline.practiceQuestion,
      sourceMode: 'ai',
    };
  }

  if (job.kind === 'coach_grade') {
    return {
      ...baseline,
      isCorrect:
        typeof aiRaw.isCorrect === 'boolean' ? aiRaw.isCorrect : Boolean(baseline.isCorrect),
      scoreLabel: asString(aiRaw.scoreLabel, asString(baseline.scoreLabel)),
      explanation: asString(aiRaw.explanation, asString(baseline.explanation)),
      whatYouMissed: asString(aiRaw.whatYouMissed, asString(baseline.whatYouMissed)),
      nextHabit: asString(aiRaw.nextHabit, asString(baseline.nextHabit)),
      sourceMode: 'ai',
    };
  }

  if (job.kind === 'chart_analyst') {
    const rawZonesObj =
      aiRaw.keyZones && typeof aiRaw.keyZones === 'object'
        ? (aiRaw.keyZones as Record<string, unknown>)
        : {};
    const sanitizedZones = sanitizeZones(rawZonesObj.zones);
    const baseZones =
      baseline.keyZones && typeof baseline.keyZones === 'object'
        ? (baseline.keyZones as Record<string, unknown>)
        : {};

    return {
      ...baseline,
      trendDirection:
        aiRaw.trendDirection && typeof aiRaw.trendDirection === 'object'
          ? {
              ...(baseline.trendDirection as Record<string, unknown>),
              ...(aiRaw.trendDirection as Record<string, unknown>),
            }
          : baseline.trendDirection,
      keyZones: {
        zones: sanitizedZones.length > 0 ? sanitizedZones : baseZones.zones,
        note: asString(rawZonesObj.note, asString(baseZones.note)).slice(0, 260),
      },
      candleReaction:
        aiRaw.candleReaction && typeof aiRaw.candleReaction === 'object'
          ? {
              ...(baseline.candleReaction as Record<string, unknown>),
              ...(aiRaw.candleReaction as Record<string, unknown>),
            }
          : baseline.candleReaction,
      summary:
        aiRaw.summary && typeof aiRaw.summary === 'object'
          ? {
              ...(baseline.summary as Record<string, unknown>),
              ...(aiRaw.summary as Record<string, unknown>),
            }
          : baseline.summary,
      sourceMode: 'ai',
    };
  }

  return baseline;
}
