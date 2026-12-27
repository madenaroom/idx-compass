import type { BrainId, Language } from '../src/types/idx.ts';

function langName(lang: Language): string {
  return lang === 'id' ? 'Bahasa Indonesia' : 'English';
}

function baseBilingualRule(lang: Language): string {
  return `Respond strictly and naturally in ${langName(lang)}. Keep standard IDX ticker codes (e.g. BBCA, BBCA.JK, IHSG) and financial abbreviations (P/E, P/BV, ROE, DER, RSI, ARA, ARB, IDX, BI Rate, USD/IDR) accurate. Use Indonesian Rupiah (IDR / Rp). Frame all views as educational scenario analysis — never give licensed financial advice or guarantee future prices. Never fabricate live order book depth. Base quantitative figures strictly on the LIVE IDX MARKET DATA provided below. Current date: ${new Date().toISOString().slice(0, 10)}.`;
}

export const CHART_INTEL_SCHEMA: Record<string, unknown> = {
  type: 'object',
  properties: {
    summary: { type: 'string' },
    lastQuotedNote: { type: 'string' },
    headlines: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          summary: { type: 'string' },
          category: { type: 'string', enum: ['headline', 'catalyst', 'dividend', 'earnings', 'technical'] },
          date: { type: 'string' },
        },
        required: ['title', 'summary', 'category', 'date'],
      },
    },
    catalysts: { type: 'array', items: { type: 'string' } },
    upcomingCorporateActions: { type: 'array', items: { type: 'string' } },
    supportResistance: {
      type: 'object',
      properties: {
        supportLevels: { type: 'array', items: { type: 'string' } },
        resistanceLevels: { type: 'array', items: { type: 'string' } },
        context: { type: 'string' },
      },
      required: ['supportLevels', 'resistanceLevels', 'context'],
    },
  },
  required: ['summary', 'lastQuotedNote', 'headlines', 'catalysts', 'upcomingCorporateActions', 'supportResistance'],
};

export function buildChartIntelPrompt(ticker: string, lang: Language, liveContext: string) {
  return {
    systemInstruction: `You are an IDX (Indonesia Stock Exchange) market research tutor. ${baseBilingualRule(lang)} Synthesize the provided TradingView IDX scanner data, Yahoo Finance 3-month swing levels, and Google News RSS headlines into a crisp, educational briefing. Do NOT invent fake dividend dates or fake quotes; if corporate action dates are not explicitly present in the headlines, state what investors should check on IDX keterbukaan informasi / Stockbit Calendar.`,
    userPrompt: `${liveContext}\n\nCreate a concise market intelligence briefing for ${ticker} (${ticker}.JK) in ${langName(lang)}. Summarize 3-5 of the provided headlines (translating/explaining cleanly if needed), list near-term catalysts, note corporate action watch points, and explain the provided support/resistance levels relative to SMA20/SMA50/SMA200 and RSI(14).`,
  };
}

export const FUNDAMENTALS_COMMENTARY_SCHEMA: Record<string, unknown> = {
  type: 'object',
  properties: {
    overview: { type: 'string' },
    sectorLens: { type: 'string' },
    tutorNotesByKey: {
      type: 'object',
      properties: {
        market_cap: { type: 'string' },
        pe_ratio: { type: 'string' },
        pbv: { type: 'string' },
        roe: { type: 'string' },
        der: { type: 'string' },
        dividend_yield: { type: 'string' },
        revenue_growth: { type: 'string' },
        net_profit_trend: { type: 'string' },
      },
      required: [
        'market_cap',
        'pe_ratio',
        'pbv',
        'roe',
        'der',
        'dividend_yield',
        'revenue_growth',
        'net_profit_trend',
      ],
    },
    redFlags: { type: 'array', items: { type: 'string' } },
    watchlistPoints: { type: 'array', items: { type: 'string' } },
  },
  required: ['overview', 'sectorLens', 'tutorNotesByKey', 'redFlags', 'watchlistPoints'],
};

export function buildFundamentalsCommentaryPrompt(ticker: string, lang: Language, liveContext: string) {
  return {
    systemInstruction: `You are an Indonesian equities fundamental analyst and patient beginner tutor. ${baseBilingualRule(lang)} Write clear, sector-aware beginner explanations strictly referencing the EXACT live figures provided below (do not contradict or fabricate numbers). Explain banking nuances (e.g., DER & P/BV matter differently for banks than miners/consumer goods) when applicable. Highlight concrete risk factors or red flags grounded in the news/metrics.`,
    userPrompt: `${liveContext}\n\nProvide:\n1. overview (2-3 sentences on the company)\n2. sectorLens (how beginners should read P/E, P/BV, ROE, DER for this specific sector)\n3. tutorNotesByKey for all 8 keys (market_cap, pe_ratio, pbv, roe, der, dividend_yield, revenue_growth, net_profit_trend — 1-2 crisp sentences each explaining what the actual figure means for ${ticker})\n4. redFlags (2-4 concrete risks from valuation, trend, news, or sector)\n5. watchlistPoints (2-4 metrics/events to monitor next).\nLanguage: ${langName(lang)}.`,
  };
}

export const BRAIN_SCHEMA: Record<string, unknown> = {
  type: 'object',
  properties: {
    stance: { type: 'string', enum: ['bullish', 'neutral', 'bearish'] },
    stanceLabel: { type: 'string' },
    headline: { type: 'string' },
    thesis: { type: 'string' },
    keyMetricsCited: { type: 'array', items: { type: 'string' } },
    bullPoints: { type: 'array', items: { type: 'string' } },
    bearPoints: { type: 'array', items: { type: 'string' } },
    entryCondition: { type: 'string' },
    invalidationTrigger: { type: 'string' },
    riskWarning: { type: 'string' },
    dataToChangeMind: { type: 'string' },
  },
  required: [
    'stance',
    'stanceLabel',
    'headline',
    'thesis',
    'keyMetricsCited',
    'bullPoints',
    'bearPoints',
    'entryCondition',
    'invalidationTrigger',
    'riskWarning',
    'dataToChangeMind',
  ],
};

const BRAIN_INSTRUCTIONS: Record<BrainId, { nameEn: string; nameId: string; focus: string }> = {
  brain_a: {
    nameEn: 'Brain A — Trend & Momentum',
    nameId: 'Otak A — Tren & Momentum',
    focus:
      'Act as Brain A (Trend & Momentum Analyst). Focus strictly on price structure, moving average alignment (SMA20/SMA50/SMA200), breakout volume at pivotal levels, trend strength, and avoiding catching falling knives.',
  },
  brain_b: {
    nameEn: 'Brain B — Value & Fundamentals',
    nameId: 'Otak B — Valuasi & Fundamental',
    focus:
      'Act as Brain B (Value & Fundamentals Analyst). Focus on valuation ratios (P/E, P/BV), profitability (ROE), debt/leverage (DER, noting banking nuances vs non-banks), revenue/EPS growth, dividend sustainability, and margin of safety.',
  },
  brain_c: {
    nameEn: 'Brain C — Risk & Mean-Reversion',
    nameId: 'Otak C — Risiko & Mean-Reversion',
    focus:
      'Act as Brain C (Risk Defense & Mean-Reversion Analyst). Focus on capital preservation, RSI(14) overbought/oversold probabilities, asymmetric Reward-to-Risk after Stockbit fees (0.15%/0.25%), ARA/ARB liquidity traps, and strict invalidation triggers.',
  },
};

export function getBrainName(id: BrainId, lang: Language): string {
  return lang === 'id' ? BRAIN_INSTRUCTIONS[id].nameId : BRAIN_INSTRUCTIONS[id].nameEn;
}

export function buildBrainPrompt(params: {
  brainId: BrainId;
  ticker: string;
  lang: Language;
  mode: 'briefing' | 'qa';
  question?: string;
  liveContext: string;
}) {
  const brain = BRAIN_INSTRUCTIONS[params.brainId];
  const stanceHint =
    params.lang === 'id'
      ? 'stanceLabel must match stance: bullish -> "Bullish / Setup Beli", neutral -> "Netral / Tunggu", bearish -> "Bearish / Hindari".'
      : 'stanceLabel must match stance: bullish -> "Bullish / Buy Setup", neutral -> "Neutral / Wait", bearish -> "Bearish / Avoid".';

  const task =
    params.mode === 'briefing'
      ? `Deliver today's educational briefing for ${params.ticker} (${params.ticker}.JK) through your specific lens using the public IDX data provided.`
      : `Answer this trader's question about ${params.ticker} (${params.ticker}.JK) using the public IDX data provided: "${params.question || `What matters most for ${params.ticker} right now?`}"`;

  return {
    systemInstruction: `${brain.focus}\n${baseBilingualRule(params.lang)}\nKeep headline punchy (<=14 words) and thesis crisp (2 sentences max) so it works cleanly in Simple view. ${stanceHint} Provide 2-3 bullPoints, 2-3 bearPoints, 2-4 keyMetricsCited taken directly from the data, clear entryCondition, invalidationTrigger, riskWarning, and dataToChangeMind.`,
    userPrompt: `${params.liveContext}\n\n${task}\nLanguage: ${langName(params.lang)}.`,
  };
}

export const CONSENSUS_SCHEMA: Record<string, unknown> = {
  type: 'object',
  properties: {
    overallTone: { type: 'string' },
    agreements: { type: 'array', items: { type: 'string' } },
    clashes: { type: 'array', items: { type: 'string' } },
    pivotalDataPoint: { type: 'string' },
  },
  required: ['overallTone', 'agreements', 'clashes', 'pivotalDataPoint'],
};

export function buildConsensusPrompt(
  ticker: string,
  lang: Language,
  summaries: Array<{ brainName: string; stance: string; headline: string; thesis: string; dataToChangeMind: string }>
) {
  return {
    systemInstruction: `You are a neutral moderator summarizing 3 analytical brains (Brain A, B, C) evaluating ${ticker} (${ticker}.JK). ${baseBilingualRule(lang)} Be concise and sharp: highlight 2 genuine agreements, 1-2 genuine clashes, and 1 pivotal data point that would change the most minds.`,
    userPrompt: `Synthesize these 3 analyses for ${ticker}:\n${JSON.stringify(summaries, null, 2)}\nRespond strictly in ${langName(lang)}.`,
  };
}

export const COACH_LESSON_SCHEMA: Record<string, unknown> = {
  type: 'object',
  properties: {
    topic: { type: 'string' },
    title: { type: 'string' },
    simpleExplanation: { type: 'string' },
    idxExample: { type: 'string' },
    keyTakeaways: { type: 'array', items: { type: 'string' } },
    commonMistake: { type: 'string' },
    practiceQuestion: {
      type: 'object',
      properties: {
        prompt: { type: 'string' },
        options: { type: 'array', items: { type: 'string' } },
        correctIndex: { type: 'integer' },
        hint: { type: 'string' },
      },
      required: ['prompt', 'options', 'correctIndex', 'hint'],
    },
  },
  required: ['topic', 'title', 'simpleExplanation', 'idxExample', 'keyTakeaways', 'commonMistake', 'practiceQuestion'],
};

export function buildCoachLessonPrompt(
  ticker: string,
  lang: Language,
  topic: string,
  liveContext: string,
  customQuestion?: string
) {
  const focus = customQuestion?.trim()
    ? `Explain this beginner question in simple language: "${customQuestion.trim()}"`
    : `Explain the concept "${topic}" clearly for an IDX beginner.`;

  return {
    systemInstruction: `You are a friendly, disciplined Stockbit & IDX beginner trading tutor. ${baseBilingualRule(lang)} Use plain language, short sentences, and practical risk-first guidance. Ground the example on IDX ticker ${ticker} (${ticker}.JK) using the LIVE IDX MARKET DATA provided below, referencing 1 lot = 100 shares or Stockbit order features where helpful. End with 1 multiple-choice practiceQuestion (exactly 4 options, correctIndex 0-3) testing trend, risk, or invalidation price logic.`,
    userPrompt: `${liveContext}\n\n${focus}\nUse ${ticker} (${ticker}.JK) as the concrete IDX example. Language: ${langName(lang)}.`,
  };
}

export const COACH_GRADE_SCHEMA: Record<string, unknown> = {
  type: 'object',
  properties: {
    isCorrect: { type: 'boolean' },
    scoreLabel: { type: 'string' },
    explanation: { type: 'string' },
    whatYouMissed: { type: 'string' },
    nextHabit: { type: 'string' },
  },
  required: ['isCorrect', 'scoreLabel', 'explanation', 'whatYouMissed', 'nextHabit'],
};

export function buildCoachGradePrompt(params: {
  ticker: string;
  lang: Language;
  topic: string;
  question: string;
  options: string[];
  correctIndex: number;
  selectedIndex: number;
  reasoning?: string;
}) {
  return {
    systemInstruction: `You are a supportive but honest IDX trading tutor grading a beginner's answer. ${baseBilingualRule(params.lang)} Check whether their chosen option matches correctIndex AND evaluate their optional written reasoning for sound risk discipline (never rewarding reckless FOMO or ignoring stop-loss).`,
    userPrompt: `Ticker: ${params.ticker}
Topic: ${params.topic}
Question: ${params.question}
Options: ${params.options.map((o, i) => `[${i}] ${o}`).join(' | ')}
Correct option index: ${params.correctIndex}
User selected index: ${params.selectedIndex}
User written reasoning: ${params.reasoning?.trim() || '(none provided)'}
Provide constructive grading in ${langName(params.lang)}.`,
  };
}

export const CHART_ANALYST_SCHEMA: Record<string, unknown> = {
  type: 'object',
  properties: {
    trendDirection: {
      type: 'object',
      properties: {
        regime: { type: 'string', enum: ['uptrend', 'downtrend', 'sideways'] },
        structureLabel: { type: 'string' },
        strength: { type: 'string' },
        maAlignment: { type: 'string' },
        explanation: { type: 'string' },
      },
      required: ['regime', 'structureLabel', 'strength', 'maAlignment', 'explanation'],
    },
    keyZones: {
      type: 'object',
      properties: {
        zones: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              type: { type: 'string', enum: ['support', 'resistance', 'supply', 'demand'] },
              lowPrice: { type: 'number' },
              highPrice: { type: 'number' },
              label: { type: 'string' },
              strength: { type: 'string' },
            },
            required: ['type', 'lowPrice', 'highPrice', 'label', 'strength'],
          },
        },
        note: { type: 'string' },
      },
      required: ['zones', 'note'],
    },
    candleReaction: {
      type: 'object',
      properties: {
        headline: { type: 'string' },
        patternsDetected: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              name: { type: 'string' },
              location: { type: 'string' },
              interpretation: { type: 'string' },
              volumeConfirmation: { type: 'string' },
            },
            required: ['name', 'location', 'interpretation', 'volumeConfirmation'],
          },
        },
        volumeAssessment: { type: 'string' },
      },
      required: ['headline', 'patternsDetected', 'volumeAssessment'],
    },
    summary: {
      type: 'object',
      properties: {
        bias: { type: 'string' },
        confirmCondition: { type: 'string' },
        invalidationCondition: { type: 'string' },
        beginnerTipTitle: { type: 'string' },
        beginnerTip: { type: 'string' },
      },
      required: [
        'bias',
        'confirmCondition',
        'invalidationCondition',
        'beginnerTipTitle',
        'beginnerTip',
      ],
    },
  },
  required: ['trendDirection', 'keyZones', 'candleReaction', 'summary'],
};

export function buildChartAnalystPrompt(params: {
  ticker: string;
  timeframeLabel: string;
  lang: Language;
  candleSummaryText: string;
  hasSnapshot: boolean;
}) {
  const snapshotNote = params.hasSnapshot
    ? 'A PNG/JPEG snapshot of the chart is attached. Cross-reference the visual structure against the numerical OHLCV data below.'
    : 'No chart screenshot was attached; rely strictly on the numerical OHLCV, EMA, swing point, volume spike, and detected pattern data below.';

  return {
    systemInstruction: `You are an experienced IDX technical chart analyst and patient beginner tutor. ${baseBilingualRule(params.lang)} Never issue guaranteed buy/sell signals — frame every observation as educational price-action analysis. Output keyZones as meaningful price RANGES (lowPrice < highPrice, rounded cleanly to realistic IDX Rupiah ticks based strictly on the candles provided). Return 3 to 5 keyZones covering nearest support, resistance, and supply/demand zones. ${snapshotNote}`,
    userPrompt: `Analyze the ${params.timeframeLabel} chart for IDX ticker ${params.ticker} (${params.ticker}.JK) in ${langName(params.lang)}.

${params.candleSummaryText}

Return the structured 4-part analysis (trendDirection, keyZones, candleReaction, summary).`,
  };
}
