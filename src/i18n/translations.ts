import type { Language, MistakeTag, TradeOutcome } from '../types/idx';

export interface TranslationDict {
  brandName: string;
  searchPlaceholder: string;
  searchButton: string;
  searchInvalid: string;
  popularStocks: string;
  coachMe: string;
  closeDrawer: string;

  // Tabs
  tabChart: string;
  tabFundamentals: string;
  tabBrains: string;
  tabWatchlist: string;
  addToWatchlist: string;
  inWatchlist: string;

  // Workspace Controls & Experience Level
  lotCalcButton: string;
  pwaInstallButton: string;
  pwaInstallTitle: string;
  pwaInstallSubtitle: string;
  pwaDesktopTitle: string;
  pwaDesktopSteps: string;
  pwaAndroidTitle: string;
  pwaAndroidSteps: string;
  pwaIosTitle: string;
  pwaIosSteps: string;
  pwaOfflineBanner: string;
  levelLabel: string;
  levelBeginner: string;
  levelIntermediate: string;
  levelExpert: string;
  shortcutHint: string;

  // Disclaimer & Market hours
  disclaimerLabel: string;
  disclaimerText: string;
  marketHoursLabel: string;
  lotRuleNote: string;
  sessionStates: {
    session_1: string;
    break: string;
    session_2: string;
    pre_open: string;
    closing_auction: string;
    post_market: string;
    holiday: string;
    closed: string;
  };
  verifyPriceNotice: string;

  // Source Mode Indicators
  sourceModeAi: string;
  sourceModeFallback: string;
  sourceModeTooltipAi: string;
  sourceModeTooltipFallback: string;

  // Live Chart Tab
  chartTitle: string;
  chartSubtitle: string;
  timeframeLabel: string;
  indicatorsActiveNote: string;
  chartLoadingOhlcv: string;
  chartNoOhlcv: string;
  chartFullView: string;
  chartExitFullView: string;
  tvFallbackTitle: string;
  tvFallbackDesc: string;
  tvOpenExternal: string;
  intelTitle: string;
  intelSubtitle: string;
  intelRefreshBtn: string;
  intelLoading: string;
  intelEmptyTitle: string;
  intelEmptyDesc: string;
  intelHeadlines: string;
  intelCatalysts: string;
  intelCorpActions: string;
  intelSupportResistance: string;
  intelSupport: string;
  intelResistance: string;
  intelLastQuotedLabel: string;
  intelCategories: {
    headline: string;
    catalyst: string;
    dividend: string;
    earnings: string;
    technical: string;
  };
  askCoachShort: string;

  // Lot & Stockbit Fee Calculator
  calcTitle: string;
  calcSubtitle: string;
  calcCapital: string;
  calcRiskPct: string;
  calcEntry: string;
  calcTarget: string;
  calcStopLoss: string;
  calcLotsLabel: string;
  calcSharesUnit: string;
  calcTotalBuyCost: string;
  calcBuyFeeNote: string;
  calcNetProfitTarget: string;
  calcNetLossStop: string;
  calcSellFeeNote: string;
  calcBreakeven: string;
  calcBreakevenTick: string;
  calcRiskReward: string;
  calcFavorable: string;
  calcUnfavorable: string;
  calcUnfavorableHint: string;
  calcMaxRiskBudget: string;
  calcErrorMissing: string;
  calcErrorRiskRange: string;
  calcErrorStopAboveEntry: string;
  calcErrorTargetBelowEntry: string;
  calcErrorCapitalTooLow: string;
  calcOffTickWarning: string;
  calcSnapTicksBtn: string;
  calcUseLastPrice: string;
  calcPartialTpTitle: string;
  calcPartialTpDesc: string;
  calcPartialTp1: string;
  calcPartialTp2: string;
  calcPartialTpTotal: string;
  calcAtrHelperTitle: string;
  calcAtrUnavailable: string;
  calcAtrSet15: string;
  calcAtrSet20: string;
  araArbTitle: string;
  araArbDesc: string;
  araLabel: string;
  arbLabel: string;
  araLimitLabel: string;
  araFcaToggle: string;
  araFcaNote: string;

  // Paper Trade Notes
  notesTitle: string;
  notesPlaceholder: string;
  notesSaveBtn: string;
  notesEmpty: string;
  notesDelete: string;
  notesApplyToCalc: string;
  notesLotsWord: string;

  // Fundamentals Tab
  fundTitle: string;
  fundSubtitle: string;
  fundFetchBtn: string;
  fundLoading: string;
  fundEmptyTitle: string;
  fundEmptyDesc: string;
  fundOverview: string;
  fundSectorLens: string;
  fundMetricsTableTitle: string;
  fundColMetric: string;
  fundColValue: string;
  fundColAsOf: string;
  fundColSource: string;
  fundColTutor: string;
  fundNotVerified: string;
  fundFetchedOnPrefix: string;
  fundAssessment: {
    strong: string;
    moderate: string;
    caution: string;
    unverified: string;
  };
  fundRedFlags: string;
  fundWatchlist: string;
  fundNoRedFlags: string;

  // 3 Neutral AI Trader Brains Tab
  brainsTitle: string;
  brainsSubtitle: string;
  brainsBriefingBtn: string;
  brainsCancelBtn: string;
  brainsQaLabel: string;
  brainsQaPlaceholder: string;
  brainsQaSubmit: string;
  brainsModeLabel: string;
  brainsModeSimple: string;
  brainsModeDetailed: string;
  brainsCacheNote: string;
  brainsEmptyTitle: string;
  brainsEmptyDesc: string;
  brainsConsensusTitle: string;
  brainsConsensusLoading: string;
  brainsConsensusError: string;
  brainsAgreements: string;
  brainsClashes: string;
  brainsPivotalData: string;
  brainsTallyBullish: string;
  brainsTallyNeutral: string;
  brainsTallyBearish: string;
  brainsRetryCard: string;
  brainsKeyMetrics: string;
  brainsBullPoints: string;
  brainsBearPoints: string;
  brainsEntryCond: string;
  brainsInvalidation: string;
  brainsRiskWarning: string;
  brainsChangeMind: string;
  brainsCardLoading: string;
  brainsQuickThesis: string;
  brainsStance: {
    bullish: string;
    neutral: string;
    bearish: string;
  };
  brainSubtitles: {
    brain_a: string;
    brain_b: string;
    brain_c: string;
  };
  brainTitles: {
    brain_a: string;
    brain_b: string;
    brain_c: string;
  };
  brainFocus: {
    brain_a: string;
    brain_b: string;
    brain_c: string;
  };
  brainsSamplePrompts: string[];

  // Coach Me Drawer
  coachTitle: string;
  coachSubtitle: string;
  coachTabLesson: string;
  coachTabChecklist: string;
  coachTabJournal: string;
  coachSelectTopic: string;
  coachCustomQuestionLabel: string;
  coachCustomQuestionPlaceholder: string;
  coachAskBtn: string;
  coachGroupIndicators: string;
  coachGroupIdx: string;
  coachGroupStockbit: string;
  coachGroupRatios: string;
  topicRsi: string;
  topicMa: string;
  topicVolume: string;
  topicForeignFlow: string;
  topicBandarmology: string;
  topicAraArb: string;
  topicLimitOrder: string;
  topicMarketOrder: string;
  topicTrailingStop: string;
  topicPePbv: string;
  topicRoeDer: string;
  topicMarketCap: string;
  topicGrowth: string;
  coachLoading: string;
  coachEmptyLesson: string;
  coachExampleHeading: string;
  coachTakeawaysHeading: string;
  coachMistakeHeading: string;
  coachPracticeHeading: string;
  coachHintLabel: string;
  coachFreeformPlaceholder: string;
  coachCheckAnswerBtn: string;
  coachGrading: string;
  coachMissedHeading: string;
  coachNextHabitHeading: string;
  coachCorrectLabel: string;
  coachNeedsReviewLabel: string;

  // Checklist
  checklistTitle: string;
  checklistSubtitle: string;
  checklistProgress: string;
  checklistResetBtn: string;
  checklistItems: {
    order_book: { title: string; desc: string };
    corporate_actions: { title: string; desc: string };
    entry_target_sl: { title: string; desc: string };
    risk_limit: { title: string; desc: string };
    virtual_practice: { title: string; desc: string };
  };

  // Mistake & Emotion Journal
  journalTitle: string;
  journalSubtitle: string;
  journalTradeType: string;
  journalTypeVirtual: string;
  journalTypeReal: string;
  journalTypeSkipped: string;
  journalTagLabel: string;
  journalOutcomeLabel: string;
  journalRLabel: string;
  journalRPlaceholder: string;
  journalEmotionLabel: string;
  journalEmotionPlaceholder: string;
  journalLessonLabel: string;
  journalLessonPlaceholder: string;
  journalSaveBtn: string;
  journalEmpty: string;
  journalClearAll: string;
  journalDelete: string;
  journalAnalyticsTitle: string;
  journalStatWinRate: string;
  journalStatAvgR: string;
  journalStatProfitFactor: string;
  journalStatExpectancy: string;
  journalStatTopMistake: string;
  journalStatNone: string;
  journalOutcomes: Record<TradeOutcome, string>;
  mistakeTags: Record<MistakeTag, string>;

  // Data Backup (Export/Import)
  exportJsonBtn: string;
  importJsonBtn: string;
  importSuccess: string;
  importInvalid: string;

  // Sources & Common
  sourcesLabel: string;
  noSources: string;
  errorTitle: string;
  retryBtn: string;
  updatedAt: string;
  activeTickerPrefix: string;
  apiErrorRateLimit: string;
  apiErrorOllamaOffline: string;
  apiErrorGeneric: string;

  // Watchlist Tab
  wlTitle: string;
  wlSubtitle: string;
  wlAddPlaceholder: string;
  wlAddBtn: string;
  wlRefreshBtn: string;
  wlAlreadyAdded: string;
  wlEmptyTitle: string;
  wlEmptyDesc: string;
  wlFilterAll: string;
  wlFilterOversold: string;
  wlFilterOverbought: string;
  wlFilterAboveMa200: string;
  wlFilterHighYield: string;
  wlSearchFilter: string;
  wlColStock: string;
  wlColPrice: string;
  wlColChange: string;
  wlColTrend: string;
  wlColRsi: string;
  wlColPe: string;
  wlColPbv: string;
  wlColRoe: string;
  wlColYield: string;
  wlColTarget: string;
  wlCol52w: string;
  wlColActions: string;
  wlAboveMa200: string;
  wlBelowMa200: string;
  wlTargetHit: string;
  wlTargetDistBelow: string;
  wlTargetDistAbove: string;
  wlSetTargetPlaceholder: string;
  wlTargetAria: string;
  wlSparklineAria: string;
  wlOpenChart: string;
  wlOpenFund: string;
  wlOpenBrains: string;
  wlRemove: string;
  wlResetDefaults: string;
  wlSummaryCount: string;
  wlSummaryUp: string;
  wlSummaryDown: string;
  wlSummaryAvgYield: string;
  wlMissingNote: string;
  wlQuickAddLabel: string;

  // Interactive Chart & Chart Analyst AI Agent
  chartModeInteractive: string;
  chartModeTv: string;
  chartSubtitleInteractive: string;
  analystTitle: string;
  analystSubtitle: string;
  analystOpenBtn: string;
  analystCollapse: string;
  analystRunBtn: string;
  analystAnalyzing: string;
  analystAutoRefresh: string;
  analystSnapshotToggle: string;
  analystUploadBtn: string;
  analystUploadClear: string;
  analystUploadInvalid: string;
  analystUploadReady: string;
  analystMtfTitle: string;
  analystEmptyTitle: string;
  analystEmptyDesc: string;
  analystCandlesLabel: string;
  analystVisionUsed: string;
  analystCardTrend: string;
  analystTrendUp: string;
  analystTrendDown: string;
  analystTrendSideways: string;
  analystStrength: string;
  analystMaAlignment: string;
  analystCardZones: string;
  analystPlotZones: string;
  analystClearZones: string;
  analystZoneSupport: string;
  analystZoneResistance: string;
  analystZoneSupply: string;
  analystZoneDemand: string;
  analystCardReaction: string;
  analystVolumeLabel: string;
  analystCardSummary: string;
  analystConfirm: string;
  analystInvalidate: string;
  analystBeginnerTip: string;
  analystEduNote: string;
}

export const TRANSLATIONS: Record<Language, TranslationDict> = {
  en: {
    brandName: 'IDX Compass',
    searchPlaceholder: 'Search BBCA, BBRI, TLKM...',
    searchButton: 'Load',
    searchInvalid: 'Enter a valid IDX stock code (3–5 letters, e.g., BBCA or BBRI.JK).',
    popularStocks: 'Popular IDX Stocks',
    coachMe: 'Coach Me',
    closeDrawer: 'Close drawer',

    tabChart: 'Live Chart',
    tabFundamentals: 'Fundamentals',
    tabBrains: '3 AI Brains',
    tabWatchlist: 'Watchlist',
    addToWatchlist: 'Watch',
    inWatchlist: 'Watching',

    lotCalcButton: 'Lot Calc',
    pwaInstallButton: 'Install App',
    pwaInstallTitle: 'Add IDX Compass Shortcut',
    pwaInstallSubtitle: 'Launch in its own window from your desktop or home screen',
    pwaDesktopTitle: 'Desktop (Chrome / Edge)',
    pwaDesktopSteps: 'Open the browser menu (⋮ or ⋯) → Cast, save, and share → Install IDX Compass (or Create shortcut and check Open as window).',
    pwaAndroidTitle: 'Android (Chrome)',
    pwaAndroidSteps: 'Open the published/shared link in Chrome, tap Menu (⋮) → Install app or Add to Home screen.',
    pwaIosTitle: 'iPhone / iPad (Safari)',
    pwaIosSteps: 'Tap the Share button in Safari, then choose Add to Home Screen.',
    pwaOfflineBanner: 'Offline mode — showing cached app shell.',
    levelLabel: 'Level',
    levelBeginner: 'Beginner',
    levelIntermediate: 'Intermediate',
    levelExpert: 'Expert',
    shortcutHint: 'Shortcuts: / Search · F Full View · 1–4 Tabs · Esc Close',

    disclaimerLabel: 'Educational only',
    disclaimerText:
      'Scenario analysis for learning, not OJK-licensed advice. Always verify order book depth and fees inside Stockbit.',
    marketHoursLabel: 'IDX: Mon–Fri 09:00–16:00 WIB / 10:00–17:00 WITA',
    lotRuleNote: '1 lot = 100 shares',
    sessionStates: {
      session_1: 'Session I Open',
      break: 'Midday Break',
      session_2: 'Session II Open',
      pre_open: 'Pre-Open',
      closing_auction: 'Closing Auction',
      post_market: 'Post-Market',
      holiday: 'Exchange Holiday',
      closed: 'Market Closed',
    },
    verifyPriceNotice: 'Always cross-check live order book depth and execution prices inside Stockbit.',

    sourceModeAi: 'Local AI',
    sourceModeFallback: 'Quantitative Fallback',
    sourceModeTooltipAi: 'Generated by your local Ollama model ($0 free).',
    sourceModeTooltipFallback: 'Generated deterministically from real OHLCV & public financial data.',

    chartTitle: 'TradingView Live Chart',
    chartSubtitle: 'Synced indicators: Volume, RSI (14), Moving Average',
    timeframeLabel: 'Timeframe',
    indicatorsActiveNote: 'Use chart toolbar to adjust indicators or compare with IHSG.',
    chartLoadingOhlcv: 'Loading IDX candles...',
    chartNoOhlcv: 'Could not load candlestick data for this timeframe.',
    chartFullView: 'Full View',
    chartExitFullView: 'Exit Full View',
    tvFallbackTitle: 'Chart widget could not load',
    tvFallbackDesc: 'Your network or content blocker may restrict external TradingView embeds.',
    tvOpenExternal: 'Open on TradingView',
    intelTitle: 'Market Context & Catalysts',
    intelSubtitle: 'Public IDX quotes, swing levels & recent news headlines',
    intelRefreshBtn: 'Fetch Market Intel',
    intelLoading: 'Fetching live IDX quotes, headlines & support/resistance...',
    intelEmptyTitle: 'No market brief fetched yet',
    intelEmptyDesc: 'Pull recent news, dividend notes, and support/resistance levels for the active ticker.',
    intelHeadlines: 'Recent Headlines',
    intelCatalysts: 'Key Catalysts',
    intelCorpActions: 'Dividends & Earnings Watch',
    intelSupportResistance: 'Support & Resistance Context',
    intelSupport: 'Support Zones',
    intelResistance: 'Resistance Zones',
    intelLastQuotedLabel: 'Quote Reference Note',
    intelCategories: {
      headline: 'Headline',
      catalyst: 'Catalyst',
      dividend: 'Dividend',
      earnings: 'Earnings',
      technical: 'Technical',
    },
    askCoachShort: 'Explain',

    calcTitle: 'IDX Lot & Fee Calculator',
    calcSubtitle: '1 lot = 100 shares · Buy 0.15% · Sell 0.25% (incl. 0.1% final tax)',
    calcCapital: 'Account Capital (IDR)',
    calcRiskPct: 'Max Risk per Trade (%)',
    calcEntry: 'Entry Price (IDR)',
    calcTarget: 'Target Price (IDR)',
    calcStopLoss: 'Stop-Loss Price (IDR)',
    calcLotsLabel: 'Recommended Size',
    calcSharesUnit: 'shares',
    calcTotalBuyCost: 'Total Buy Cost (incl. 0.15% fee)',
    calcBuyFeeNote: 'Buy fee (0.15%)',
    calcNetProfitTarget: 'Est. Net Profit at Target',
    calcNetLossStop: 'Est. Net Loss at Stop-Loss',
    calcSellFeeNote: 'Sell fee (0.25% incl. tax & levy)',
    calcBreakeven: 'Fee-Adjusted Breakeven',
    calcBreakevenTick: 'Next executable tick',
    calcRiskReward: 'Risk-to-Reward Ratio',
    calcFavorable: 'Favorable (≥ 1:1.5)',
    calcUnfavorable: 'Unfavorable (< 1:1.5)',
    calcUnfavorableHint: 'Consider waiting for a tighter stop or higher target so upside justifies risk.',
    calcMaxRiskBudget: 'Max risk budget',
    calcErrorMissing: 'Enter positive IDR values for capital, risk %, entry, target, and stop-loss.',
    calcErrorRiskRange: 'Risk % must be greater than 0 and no more than 100.',
    calcErrorStopAboveEntry: 'Stop-loss must be lower than Entry Price for a long IDX setup.',
    calcErrorTargetBelowEntry: 'Target Price must be higher than Entry Price.',
    calcErrorCapitalTooLow: 'Capital or risk budget is too small to afford 1 lot (100 shares) at this stop distance.',
    calcOffTickWarning: 'One or more prices are off the standard IDX tick fraction.',
    calcSnapTicksBtn: 'Snap to IDX Ticks',
    calcUseLastPrice: 'Use Last Price',
    calcPartialTpTitle: '50/50 Partial Take-Profit Plan',
    calcPartialTpDesc: 'Lock half at midpoint while letting the rest aim for target.',
    calcPartialTp1: 'TP1 (50% mid)',
    calcPartialTp2: 'TP2 (final)',
    calcPartialTpTotal: 'Combined Net Profit',
    calcAtrHelperTitle: 'ATR(14) Volatility Stop Helper',
    calcAtrUnavailable: 'Load chart candles first to compute ATR(14).',
    calcAtrSet15: 'Set 1.5× ATR Stop',
    calcAtrSet20: 'Set 2× ATR Stop',
    araArbTitle: 'IDX Auto Rejection (ARA / ARB)',
    araArbDesc:
      'Daily price limits can lock liquidity during extreme moves — hitting ARB means no buyers may fill your stop-loss.',
    araLabel: 'Est. ARA Ceiling',
    arbLabel: 'Est. ARB Floor',
    araLimitLabel: 'Daily symmetric limit',
    araFcaToggle: 'FCA Stock (±10%)',
    araFcaNote: 'Full Call Auction (FCA / Papan Pemantauan Khusus) stocks use narrower ±10% daily limits.',

    notesTitle: 'Paper Trade Notes',
    notesPlaceholder: 'Record your thesis, chart pattern, or invalidation reason before testing in Stockbit Virtual Trading...',
    notesSaveBtn: 'Save Note',
    notesEmpty: 'No paper trade notes saved yet.',
    notesDelete: 'Delete',
    notesApplyToCalc: 'Load Setup',
    notesLotsWord: 'lots',

    fundTitle: 'Stock Fundamentals',
    fundSubtitle: 'Public financial ratios with fetch dates, source links, and plain-language tutoring',
    fundFetchBtn: 'Analyze Fundamentals',
    fundLoading: 'Retrieving public IDX financial ratios and filings...',
    fundEmptyTitle: 'Ready to inspect fundamentals',
    fundEmptyDesc: 'Click Analyze Fundamentals to fetch public financial ratios, sources, and sector context.',
    fundOverview: 'Company Overview',
    fundSectorLens: 'How to Read These Ratios for This Sector',
    fundMetricsTableTitle: 'Metrics Breakdown',
    fundColMetric: 'Metric',
    fundColValue: 'Value',
    fundColAsOf: 'Fetched / Period',
    fundColSource: 'Source',
    fundColTutor: 'Beginner Explanation',
    fundNotVerified: 'Not verified',
    fundFetchedOnPrefix: 'Fetched on',
    fundAssessment: {
      strong: 'Strong',
      moderate: 'Moderate',
      caution: 'Caution',
      unverified: 'Unverified',
    },
    fundRedFlags: 'Red Flags & Disclosure Risks',
    fundWatchlist: 'Items to Monitor',
    fundNoRedFlags: 'No major unaddressed red flags surfaced in this public data snapshot.',

    brainsTitle: '3 AI Trader Brains',
    brainsSubtitle: 'Three neutral analytical lenses based on public IDX data and quantitative analysis',
    brainsBriefingBtn: 'Run Market Briefing',
    brainsCancelBtn: 'Cancel',
    brainsQaLabel: 'Ask the 3 Trader Brains',
    brainsQaPlaceholder: 'e.g., What risks and triggers matter most for BBCA today?',
    brainsQaSubmit: 'Ask All 3',
    brainsModeLabel: 'Answer depth',
    brainsModeSimple: 'Simple',
    brainsModeDetailed: 'Detailed',
    brainsCacheNote: 'Cached for current ticker & mode',
    brainsEmptyTitle: 'Compare three complementary lenses side by side',
    brainsEmptyDesc:
      'Run a Market Briefing or ask any question about the active IDX ticker to compare trend momentum, fundamental value, and risk/mean-reversion perspectives.',
    brainsConsensusTitle: 'Consensus & Disagreement Summary',
    brainsConsensusLoading: 'Synthesizing agreements and clashes across completed lenses...',
    brainsConsensusError: 'Could not generate the consensus summary right now.',
    brainsAgreements: 'Where They Agree',
    brainsClashes: 'Where They Clash',
    brainsPivotalData: 'Single Data Point That Changes Minds',
    brainsTallyBullish: 'Bullish / Constructive',
    brainsTallyNeutral: 'Neutral / Wait',
    brainsTallyBearish: 'Bearish / Cautious',
    brainsRetryCard: 'Retry Brain',
    brainsKeyMetrics: 'Key Metrics Cited',
    brainsBullPoints: 'Constructive Factors',
    brainsBearPoints: 'Concerns & Risks',
    brainsEntryCond: 'Hypothetical Entry Condition',
    brainsInvalidation: 'Invalidation Trigger',
    brainsRiskWarning: 'Risk Warning',
    brainsChangeMind: 'What Changes This View',
    brainsCardLoading: 'Analyzing public data & technicals...',
    brainsQuickThesis: 'Quick Take',
    brainsStance: {
      bullish: 'Bullish / Constructive',
      neutral: 'Neutral / Wait',
      bearish: 'Bearish / Cautious',
    },
    brainTitles: {
      brain_a: 'Brain A · Trend & Momentum',
      brain_b: 'Brain B · Value & Fundamentals',
      brain_c: 'Brain C · Risk & Mean-Reversion',
    },
    brainSubtitles: {
      brain_a: 'Market structure, EMAs & breakout volume',
      brain_b: 'Valuation, ROE, balance sheet & dividends',
      brain_c: 'Downside defense, RSI extremes & volatility',
    },
    brainFocus: {
      brain_a: 'Price trend alignment, higher highs/lows, EMA20/50/200 slope & volume confirmation',
      brain_b: 'P/E, P/BV, ROE consistency, debt safety, earnings trend & dividend cushion',
      brain_c: 'Reward-to-risk asymmetry, RSI stretch, drawdown defense & liquidity risk',
    },
    brainsSamplePrompts: [
      'What is the balanced scenario for {ticker} today?',
      'What is the biggest trap beginners miss in {ticker}?',
      'How should I manage risk around support/resistance on {ticker}?',
    ],

    coachTitle: 'Coach Me Tutor',
    coachSubtitle: 'Learn IDX concepts, indicators, and Stockbit discipline using your active ticker',
    coachTabLesson: 'Lessons & Quiz',
    coachTabChecklist: 'Checklist',
    coachTabJournal: 'Journal',
    coachSelectTopic: 'Pick a concept to learn with {ticker}',
    coachCustomQuestionLabel: 'Or ask about any chart term or setup',
    coachCustomQuestionPlaceholder: 'e.g., How do I spot a fake breakout on {ticker}?',
    coachAskBtn: 'Teach Me',
    coachGroupIndicators: 'Chart Indicators',
    coachGroupIdx: 'IDX Market Mechanics',
    coachGroupStockbit: 'Stockbit Order Types',
    coachGroupRatios: 'Fundamental Ratios',
    topicRsi: 'RSI (14)',
    topicMa: 'Moving Averages',
    topicVolume: 'Volume',
    topicForeignFlow: 'Foreign Flow',
    topicBandarmology: 'Bandarmology',
    topicAraArb: 'ARA / ARB Limits',
    topicLimitOrder: 'Limit Order',
    topicMarketOrder: 'Market Order',
    topicTrailingStop: 'Trailing Stop',
    topicPePbv: 'P/E & P/BV',
    topicRoeDer: 'ROE & DER',
    topicMarketCap: 'Market Cap',
    topicGrowth: 'Revenue & Profit Growth',
    coachLoading: 'Building your beginner lesson with {ticker}...',
    coachEmptyLesson: 'Choose a concept above (or click any Explain button) for a plain-language lesson and 1 practice question.',
    coachExampleHeading: 'Example Using {ticker}',
    coachTakeawaysHeading: 'Key Takeaways',
    coachMistakeHeading: 'Common Beginner Mistake',
    coachPracticeHeading: 'Quick Practice Question',
    coachHintLabel: 'Hint',
    coachFreeformPlaceholder: 'Optional: explain your reasoning in your own words...',
    coachCheckAnswerBtn: 'Check My Answer',
    coachGrading: 'Grading your reasoning...',
    coachMissedHeading: 'What to Watch / Missed Detail',
    coachNextHabitHeading: 'Habit to Build',
    coachCorrectLabel: 'Solid answer',
    coachNeedsReviewLabel: 'Review this concept',

    checklistTitle: 'Before You Order on Stockbit',
    checklistSubtitle: 'Complete all 5 checks before risking real Rupiah',
    checklistProgress: '{done} of {total} completed',
    checklistResetBtn: 'Reset Checklist',
    checklistItems: {
      order_book: {
        title: 'Verify Live Order Book in Stockbit',
        desc: 'Check real bid/offer queues, spread width, and trading volume before deciding an entry price.',
      },
      corporate_actions: {
        title: 'Check Upcoming Corporate Actions',
        desc: 'Confirm ex-dividend dates, earnings releases, RUPS, rights issues, or stock splits on IDX.',
      },
      entry_target_sl: {
        title: 'Define Entry, Target & Stop-Loss',
        desc: 'Write down exact prices and verify Reward-to-Risk is at least 1:1.5 after 0.15% / 0.25% fees.',
      },
      risk_limit: {
        title: 'Keep Risk Within Your Limit',
        desc: 'Cap max loss at 1%–2% of your account per trade using whole lots (1 lot = 100 shares).',
      },
      virtual_practice: {
        title: 'Test in Stockbit Virtual Trading First',
        desc: 'Paper-trade the setup in Stockbit’s Rp 100 juta virtual trading account before placing real orders.',
      },
    },

    journalTitle: 'Trade Mistake & Emotion Journal',
    journalSubtitle: 'Log decisions privately in your browser',
    journalTradeType: 'Entry Type',
    journalTypeVirtual: 'Virtual',
    journalTypeReal: 'Real',
    journalTypeSkipped: 'Skipped',
    journalTagLabel: 'Behavior Tag',
    journalOutcomeLabel: 'Outcome',
    journalRLabel: 'R-Multiple',
    journalRPlaceholder: 'e.g. 1.5 or -1',
    journalEmotionLabel: 'Emotion Felt',
    journalEmotionPlaceholder: 'e.g., Calm, anxious about missing out, impatient...',
    journalLessonLabel: 'One Lesson Learned',
    journalLessonPlaceholder: 'What will you repeat or avoid next time?',
    journalSaveBtn: 'Log Journal Entry',
    journalEmpty: 'No journal entries yet. Tracking behavior beats tracking luck.',
    journalClearAll: 'Clear All',
    journalDelete: 'Delete',
    journalAnalyticsTitle: 'Trade Journal Analytics',
    journalStatWinRate: 'Win Rate',
    journalStatAvgR: 'Avg R',
    journalStatProfitFactor: 'Profit Factor',
    journalStatExpectancy: 'Expectancy',
    journalStatTopMistake: 'Top Mistake',
    journalStatNone: '—',
    journalOutcomes: {
      open: 'Open',
      win: 'Win',
      loss: 'Loss',
      breakeven: 'Breakeven',
    },
    mistakeTags: {
      followed_plan: 'Followed Plan',
      skipped_wisely: 'Skipped Wisely',
      fomo: 'FOMO',
      revenge_trade: 'Revenge Trade',
      news_chasing: 'News Chasing',
      moved_stop_loss: 'Moved Stop-Loss',
      oversized_lot: 'Oversized Lot',
    },

    exportJsonBtn: 'Export JSON',
    importJsonBtn: 'Import JSON',
    importSuccess: 'Data imported cleanly.',
    importInvalid: 'Invalid backup JSON file.',

    sourcesLabel: 'Sources',
    noSources: 'No external links returned for this response.',
    errorTitle: 'Could not complete request',
    retryBtn: 'Try Again',
    updatedAt: 'Updated',
    activeTickerPrefix: 'Active Ticker',
    apiErrorRateLimit: 'Rate limit reached. Please wait a moment and retry.',
    apiErrorOllamaOffline: 'Using built-in quantitative analysis based on public IDX data.',
    apiErrorGeneric: 'Unable to reach the service right now. Please try again.',

    wlTitle: 'IDX Watchlist',
    wlSubtitle: 'Quotes, valuation ratios, technical trend status & 20-day price movement',
    wlAddPlaceholder: 'Add ticker (GOTO, ANTM, UNVR)...',
    wlAddBtn: 'Add',
    wlRefreshBtn: 'Refresh',
    wlAlreadyAdded: 'Already on your watchlist.',
    wlEmptyTitle: 'Your watchlist is empty',
    wlEmptyDesc: 'Add IDX stock codes above to monitor prices, RSI, moving averages, and valuation ratios side by side.',
    wlFilterAll: 'All Stocks',
    wlFilterOversold: 'RSI < 35',
    wlFilterOverbought: 'RSI > 65',
    wlFilterAboveMa200: 'Above MA200',
    wlFilterHighYield: 'Yield ≥ 5%',
    wlSearchFilter: 'Filter list...',
    wlColStock: 'Ticker',
    wlColPrice: 'Last Price',
    wlColChange: 'Day Chg',
    wlColTrend: '20D Trend',
    wlColRsi: 'RSI (14)',
    wlColPe: 'P/E',
    wlColPbv: 'P/BV',
    wlColRoe: 'ROE',
    wlColYield: 'Div Yield',
    wlColTarget: 'Target Entry',
    wlCol52w: '52W Range',
    wlColActions: 'Inspect',
    wlAboveMa200: 'Above MA200',
    wlBelowMa200: 'Below MA200',
    wlTargetHit: 'At Target',
    wlTargetDistBelow: '{pct}% below',
    wlTargetDistAbove: '{pct}% above',
    wlSetTargetPlaceholder: 'Target IDR',
    wlTargetAria: 'Target entry price for {symbol}',
    wlSparklineAria: '20-day trend sparkline for {symbol}',
    wlOpenChart: 'Chart',
    wlOpenFund: 'Fundamentals',
    wlOpenBrains: '3 Brains',
    wlRemove: 'Remove',
    wlResetDefaults: 'Reset Defaults',
    wlSummaryCount: 'Tracked',
    wlSummaryUp: 'Advancing',
    wlSummaryDown: 'Declining',
    wlSummaryAvgYield: 'Avg Yield',
    wlMissingNote: 'Could not retrieve data for:',
    wlQuickAddLabel: 'Quick add:',

    chartModeInteractive: 'Interactive Chart',
    chartModeTv: 'TradingView Embed',
    chartSubtitleInteractive: 'Candlesticks, Volume, EMA 20/50/200 & AI zone bands',
    analystTitle: 'AI Chart Analyst',
    analystSubtitle: 'OHLCV price-action & zone read',
    analystOpenBtn: 'AI Analyst',
    analystCollapse: 'Collapse panel',
    analystRunBtn: 'Analyze Current Chart',
    analystAnalyzing: 'Inspecting chart structure...',
    analystAutoRefresh: 'Auto-refresh',
    analystSnapshotToggle: 'Snapshot',
    analystUploadBtn: 'Upload Chart Image',
    analystUploadClear: 'Remove image',
    analystUploadInvalid: 'Choose a PNG, JPEG, or WebP image under 2 MB.',
    analystUploadReady: 'Chart image attached',
    analystMtfTitle: 'Multi-Timeframe Trend Alignment',
    analystEmptyTitle: 'Ready to read this chart',
    analystEmptyDesc:
      'Run the AI Chart Analyst to inspect trend structure, support/resistance ranges, and candle reactions on the loaded OHLCV bars.',
    analystCandlesLabel: 'bars',
    analystVisionUsed: 'Vision',
    analystCardTrend: 'Trend Direction',
    analystTrendUp: 'Uptrend',
    analystTrendDown: 'Downtrend',
    analystTrendSideways: 'Sideways / Range',
    analystStrength: 'Strength',
    analystMaAlignment: 'Moving Averages',
    analystCardZones: 'Key Zones',
    analystPlotZones: 'Plot on Chart',
    analystClearZones: 'Clear Zones',
    analystZoneSupport: 'Support',
    analystZoneResistance: 'Resistance',
    analystZoneSupply: 'Supply',
    analystZoneDemand: 'Demand',
    analystCardReaction: 'Candle Reaction',
    analystVolumeLabel: 'Volume',
    analystCardSummary: 'Summary & Beginner Tip',
    analystConfirm: 'Confirms if',
    analystInvalidate: 'Invalidates if',
    analystBeginnerTip: 'Beginner Note',
    analystEduNote:
      'Educational chart reading only — not a guaranteed buy/sell signal or financial advice.',
  },

  id: {
    brandName: 'IDX Compass',
    searchPlaceholder: 'Cari BBCA, BBRI, TLKM...',
    searchButton: 'Muat',
    searchInvalid: 'Masukkan kode saham BEI yang valid (3–5 huruf, mis. BBCA atau BBRI.JK).',
    popularStocks: 'Saham Populer BEI',
    coachMe: 'Latih Saya',
    closeDrawer: 'Tutup panel',

    tabChart: 'Grafik Live',
    tabFundamentals: 'Fundamental',
    tabBrains: '3 Otak AI',
    tabWatchlist: 'Watchlist',
    addToWatchlist: 'Pantau',
    inWatchlist: 'Dipantau',

    lotCalcButton: 'Kalkulator Lot',
    pwaInstallButton: 'Pasang App',
    pwaInstallTitle: 'Buat Pintasan IDX Compass',
    pwaInstallSubtitle: 'Buka di jendela terpisah dari desktop atau layar utama',
    pwaDesktopTitle: 'Desktop (Chrome / Edge)',
    pwaDesktopSteps: 'Buka menu browser (⋮ atau ⋯) → Cast, save, and share → Install IDX Compass (atau Create shortcut lalu centang Open as window).',
    pwaAndroidTitle: 'Android (Chrome)',
    pwaAndroidSteps: 'Buka tautan publik/terbagi di Chrome, ketuk Menu (⋮) → Pasang aplikasi atau Tambahkan ke layar utama.',
    pwaIosTitle: 'iPhone / iPad (Safari)',
    pwaIosSteps: 'Ketuk tombol Bagikan di Safari, lalu pilih Tambahkan ke Layar Utama.',
    pwaOfflineBanner: 'Mode offline — menampilkan tampilan aplikasi tersimpan.',
    levelLabel: 'Level',
    levelBeginner: 'Pemula',
    levelIntermediate: 'Menengah',
    levelExpert: 'Ahli',
    shortcutHint: 'Pintasan: / Cari · F Layar Penuh · 1–4 Tab · Esc Tutup',

    disclaimerLabel: 'Edukasi saja',
    disclaimerText:
      'Analisis skenario untuk belajar, bukan saran resmi OJK. Selalu cek order book dan fee live di Stockbit.',
    marketHoursLabel: 'BEI: Sen–Jum 09:00–16:00 WIB / 10:00–17:00 WITA',
    lotRuleNote: '1 lot = 100 lembar',
    sessionStates: {
      session_1: 'Sesi I Buka',
      break: 'Istirahat Siang',
      session_2: 'Sesi II Buka',
      pre_open: 'Pra-Pembukaan',
      closing_auction: 'Lelang Penutupan',
      post_market: 'Pasca-Pasar',
      holiday: 'Libur Bursa',
      closed: 'Pasar Tutup',
    },
    verifyPriceNotice: 'Selalu cek ulang antrean bid/offer (order book) dan harga eksekusi live langsung di Stockbit.',

    sourceModeAi: 'AI Lokal',
    sourceModeFallback: 'Analisis Kuantitatif',
    sourceModeTooltipAi: 'Dihasilkan oleh model Ollama lokal Anda (gratis Rp 0).',
    sourceModeTooltipFallback: 'Dihitung deterministik dari OHLCV asli & data keuangan publik.',

    chartTitle: 'Grafik Live TradingView',
    chartSubtitle: 'Indikator aktif: Volume, RSI (14), Moving Average',
    timeframeLabel: 'Rentang Waktu',
    indicatorsActiveNote: 'Gunakan toolbar grafik untuk mengatur indikator atau membandingkan dengan IHSG.',
    chartLoadingOhlcv: 'Memuat data candle BEI...',
    chartNoOhlcv: 'Data candlestick untuk rentang waktu ini gagal dimuat.',
    chartFullView: 'Layar Penuh',
    chartExitFullView: 'Keluar Layar Penuh',
    tvFallbackTitle: 'Widget grafik gagal dimuat',
    tvFallbackDesc: 'Jaringan atau pemblokir konten Anda mungkin membatasi embed eksternal TradingView.',
    tvOpenExternal: 'Buka di TradingView',
    intelTitle: 'Konteks Pasar & Katalis',
    intelSubtitle: 'Data publik BEI, level swing & berita terbaru',
    intelRefreshBtn: 'Ambil Info Pasar',
    intelLoading: 'Mengambil harga live BEI, berita terbaru & level support/resistance...',
    intelEmptyTitle: 'Ringkasan pasar belum diambil',
    intelEmptyDesc: 'Ambil berita terbaru, info dividen, dan area support/resistance untuk saham aktif.',
    intelHeadlines: 'Berita Terbaru',
    intelCatalysts: 'Katalis Utama',
    intelCorpActions: 'Pantauan Dividen & Laba',
    intelSupportResistance: 'Konteks Support & Resistance',
    intelSupport: 'Area Support',
    intelResistance: 'Area Resistance',
    intelLastQuotedLabel: 'Catatan Referensi Harga',
    intelCategories: {
      headline: 'Berita',
      catalyst: 'Katalis',
      dividend: 'Dividen',
      earnings: 'Laba',
      technical: 'Teknikal',
    },
    askCoachShort: 'Jelaskan',

    calcTitle: 'Kalkulator Lot & Fee BEI',
    calcSubtitle: '1 lot = 100 lembar · Beli 0,15% · Jual 0,25% (termasuk pajak final 0,1%)',
    calcCapital: 'Modal Akun (IDR)',
    calcRiskPct: 'Risiko Maks per Transaksi (%)',
    calcEntry: 'Harga Entry (IDR)',
    calcTarget: 'Harga Target (IDR)',
    calcStopLoss: 'Harga Stop-Loss (IDR)',
    calcLotsLabel: 'Ukuran Posisi Disarankan',
    calcSharesUnit: 'lembar',
    calcTotalBuyCost: 'Total Nilai Beli (incl. fee 0,15%)',
    calcBuyFeeNote: 'Fee beli (0,15%)',
    calcNetProfitTarget: 'Est. Laba Bersih di Target',
    calcNetLossStop: 'Est. Rugi Bersih di Stop-Loss',
    calcSellFeeNote: 'Fee jual (0,25% incl. pajak & levy)',
    calcBreakeven: 'Titik Impas Setelah Biaya',
    calcBreakevenTick: 'Tick eksekusi berikutnya',
    calcRiskReward: 'Rasio Risk-to-Reward',
    calcFavorable: 'Menarik (≥ 1:1,5)',
    calcUnfavorable: 'Kurang Ideal (< 1:1,5)',
    calcUnfavorableHint: 'Pertimbangkan menunggu stop-loss lebih ketat atau target lebih tinggi.',
    calcMaxRiskBudget: 'Batas risiko maksimal',
    calcErrorMissing: 'Masukkan angka IDR positif untuk modal, % risiko, entry, target, dan stop-loss.',
    calcErrorRiskRange: 'Persentase risiko harus lebih dari 0 dan maksimal 100.',
    calcErrorStopAboveEntry: 'Stop-loss harus lebih rendah dari Harga Entry untuk posisi beli BEI.',
    calcErrorTargetBelowEntry: 'Harga Target harus lebih tinggi dari Harga Entry.',
    calcErrorCapitalTooLow: 'Modal atau batas risiko terlalu kecil untuk membeli 1 lot (100 lembar) pada jarak stop ini.',
    calcOffTickWarning: 'Satu atau lebih harga tidak berada pada fraksi tick standar BEI.',
    calcSnapTicksBtn: 'Bulatkan ke Tick BEI',
    calcUseLastPrice: 'Pakai Harga Terakhir',
    calcPartialTpTitle: 'Rencana Take-Profit Parsial 50/50',
    calcPartialTpDesc: 'Amankan separuh di titik tengah dan biarkan sisanya ke target akhir.',
    calcPartialTp1: 'TP1 (50% tengah)',
    calcPartialTp2: 'TP2 (akhir)',
    calcPartialTpTotal: 'Total Laba Bersih',
    calcAtrHelperTitle: 'Bantu Stop Volatilitas ATR(14)',
    calcAtrUnavailable: 'Muat candle grafik terlebih dahulu untuk menghitung ATR(14).',
    calcAtrSet15: 'Stop 1,5× ATR',
    calcAtrSet20: 'Stop 2× ATR',
    araArbTitle: 'Auto Rejection BEI (ARA / ARB)',
    araArbDesc:
      'Batas harian dapat mengunci likuiditas saat volatilitas ekstrem — menyentuh ARB berarti stop-loss bisa tidak terisi.',
    araLabel: 'Est. Batas Atas ARA',
    arbLabel: 'Est. Batas Bawah ARB',
    araLimitLabel: 'Batas simetris harian',
    araFcaToggle: 'Saham FCA (±10%)',
    araFcaNote: 'Saham Papan Pemantauan Khusus (FCA) memiliki batas lebih sempit ±10%.',

    notesTitle: 'Catatan Paper Trade',
    notesPlaceholder: 'Catat alasan analisis, pola grafik, atau titik invalidasi sebelum uji di Stockbit Virtual Trading...',
    notesSaveBtn: 'Simpan Catatan',
    notesEmpty: 'Belum ada catatan paper trade tersimpan.',
    notesDelete: 'Hapus',
    notesApplyToCalc: 'Muat Setup',
    notesLotsWord: 'lot',

    fundTitle: 'Fundamental Saham',
    fundSubtitle: 'Rasio keuangan publik dengan tanggal pengambilan, tautan sumber, dan penjelasan pemula',
    fundFetchBtn: 'Analisis Fundamental',
    fundLoading: 'Mengambil rasio keuangan dan data publik BEI...',
    fundEmptyTitle: 'Siap menganalisis fundamental',
    fundEmptyDesc: 'Klik Analisis Fundamental untuk mengambil rasio publik, sumber, dan konteks sektor.',
    fundOverview: 'Ringkasan Perusahaan',
    fundSectorLens: 'Cara Membaca Rasio untuk Sektor Ini',
    fundMetricsTableTitle: 'Rincian Metrik Keuangan',
    fundColMetric: 'Metrik',
    fundColValue: 'Nilai',
    fundColAsOf: 'Diambil / Periode',
    fundColSource: 'Sumber',
    fundColTutor: 'Penjelasan Pemula',
    fundNotVerified: 'Belum terverifikasi',
    fundFetchedOnPrefix: 'Diambil pada',
    fundAssessment: {
      strong: 'Kuat',
      moderate: 'Moderat',
      caution: 'Waspada',
      unverified: 'Belum terverifikasi',
    },
    fundRedFlags: 'Tanda Bahaya & Risiko',
    fundWatchlist: 'Hal yang Perlu Dipantau',
    fundNoRedFlags: 'Tidak ada tanda bahaya besar yang muncul dalam ringkasan data publik ini.',

    brainsTitle: '3 Otak Trader AI',
    brainsSubtitle: 'Tiga sudut pandang netral berbasis data publik BEI dan analisis kuantitatif',
    brainsBriefingBtn: 'Jalankan Ringkasan Pasar',
    brainsCancelBtn: 'Batal',
    brainsQaLabel: 'Tanya ke 3 Otak Trader',
    brainsQaPlaceholder: 'mis. Risiko dan pemicu apa yang paling penting di BBCA hari ini?',
    brainsQaSubmit: 'Tanya Semua 3',
    brainsModeLabel: 'Kedalaman jawaban',
    brainsModeSimple: 'Ringkas',
    brainsModeDetailed: 'Detail',
    brainsCacheNote: 'Tersimpan di cache untuk emiten & mode aktif',
    brainsEmptyTitle: 'Bandingkan tiga sudut pandang berdampingan',
    brainsEmptyDesc:
      'Jalankan Ringkasan Pasar atau ajukan pertanyaan untuk membandingkan tren/momentum, nilai fundamental, dan risiko/mean-reversion.',
    brainsConsensusTitle: 'Ringkasan Konsensus & Perbedaan',
    brainsConsensusLoading: 'Merangkum titik sepakat dan benturan dari otak yang selesai...',
    brainsConsensusError: 'Ringkasan konsensus gagal dibuat saat ini.',
    brainsAgreements: 'Titik Kesepakatan',
    brainsClashes: 'Titik Perbedaan',
    brainsPivotalData: 'Satu Data Penentu Perubahan Pandangan',
    brainsTallyBullish: 'Bullish / Konstruktif',
    brainsTallyNeutral: 'Netral / Tunggu',
    brainsTallyBearish: 'Bearish / Waspada',
    brainsRetryCard: 'Ulangi Otak',
    brainsKeyMetrics: 'Metrik Utama Dikutip',
    brainsBullPoints: 'Faktor Pendukung',
    brainsBearPoints: 'Kekhawatiran & Risiko',
    brainsEntryCond: 'Kondisi Entry Hipotetis',
    brainsInvalidation: 'Pemicu Invalidasi',
    brainsRiskWarning: 'Peringatan Risiko',
    brainsChangeMind: 'Yang Mengubah Pandangan Ini',
    brainsCardLoading: 'Menganalisis data publik & teknikal...',
    brainsQuickThesis: 'Inti Cepat',
    brainsStance: {
      bullish: 'Bullish / Konstruktif',
      neutral: 'Netral / Tunggu',
      bearish: 'Bearish / Waspada',
    },
    brainTitles: {
      brain_a: 'Otak A · Tren & Momentum',
      brain_b: 'Otak B · Nilai & Fundamental',
      brain_c: 'Otak C · Risiko & Mean-Reversion',
    },
    brainSubtitles: {
      brain_a: 'Struktur harga, EMA & volume breakout',
      brain_b: 'Valuasi, ROE, neraca & dividen',
      brain_c: 'Pertahanan modal, ekstrem RSI & volatilitas',
    },
    brainFocus: {
      brain_a: 'Kesesuaian tren harga, higher high/low, arah EMA20/50/200 & konfirmasi volume',
      brain_b: 'P/E, P/BV, konsistensi ROE, keamanan utang, tren laba & bantalan dividen',
      brain_c: 'Asimetri risk-reward, jenuh beli/jual RSI, batas drawdown & risiko likuiditas',
    },
    brainsSamplePrompts: [
      'Bagaimana skenario seimbang untuk {ticker} hari ini?',
      'Jebakan terbesar apa yang sering terlewat pemula di {ticker}?',
      'Bagaimana mengelola risiko di sekitar support/resistance {ticker}?',
    ],

    coachTitle: 'Tutor Latih Saya',
    coachSubtitle: 'Pelajari istilah BEI, indikator, dan disiplin order Stockbit memakai saham aktif',
    coachTabLesson: 'Materi & Kuis',
    coachTabChecklist: 'Ceklis',
    coachTabJournal: 'Jurnal',
    coachSelectTopic: 'Pilih konsep untuk dipelajari dengan {ticker}',
    coachCustomQuestionLabel: 'Atau tanya istilah grafik atau setup apa pun',
    coachCustomQuestionPlaceholder: 'mis. Bagaimana mengenali false breakout pada {ticker}?',
    coachAskBtn: 'Ajari Saya',
    coachGroupIndicators: 'Indikator Grafik',
    coachGroupIdx: 'Mekanisme Pasar BEI',
    coachGroupStockbit: 'Tipe Order Stockbit',
    coachGroupRatios: 'Rasio Fundamental',
    topicRsi: 'RSI (14)',
    topicMa: 'Moving Averages',
    topicVolume: 'Volume',
    topicForeignFlow: 'Foreign Flow',
    topicBandarmology: 'Bandarmology',
    topicAraArb: 'Batas ARA / ARB',
    topicLimitOrder: 'Limit Order',
    topicMarketOrder: 'Market Order',
    topicTrailingStop: 'Trailing Stop',
    topicPePbv: 'P/E & P/BV',
    topicRoeDer: 'ROE & DER',
    topicMarketCap: 'Kapitalisasi Pasar',
    topicGrowth: 'Pertumbuhan Pendapatan & Laba',
    coachLoading: 'Menyiapkan materi pemula dengan contoh {ticker}...',
    coachEmptyLesson: 'Pilih konsep di atas (atau klik tombol Jelaskan) untuk mendapat materi ringkas dan 1 soal latihan.',
    coachExampleHeading: 'Contoh pada {ticker}',
    coachTakeawaysHeading: 'Poin Penting',
    coachMistakeHeading: 'Kesalahan Umum Pemula',
    coachPracticeHeading: 'Soal Latihan Singkat',
    coachHintLabel: 'Petunjuk',
    coachFreeformPlaceholder: 'Opsional: jelaskan alasan jawabanmu dengan kata-kata sendiri...',
    coachCheckAnswerBtn: 'Periksa Jawaban',
    coachGrading: 'Menilai pemahamanmu...',
    coachMissedHeading: 'Detail yang Terlewat / Perlu Diwaspadai',
    coachNextHabitHeading: 'Kebiasaan yang Perlu Dibangun',
    coachCorrectLabel: 'Jawaban tepat',
    coachNeedsReviewLabel: 'Perlu dipelajari lagi',

    checklistTitle: 'Sebelum Order di Stockbit',
    checklistSubtitle: 'Lengkapi seluruh 5 pemeriksaan sebelum mempertaruhkan Rupiah asli',
    checklistProgress: '{done} dari {total} selesai',
    checklistResetBtn: 'Ulangi Ceklis',
    checklistItems: {
      order_book: {
        title: 'Cek Order Book Live di Stockbit',
        desc: 'Periksa antrean bid/offer asli, selisih harga (spread), dan volume transaksi sebelum menentukan entry.',
      },
      corporate_actions: {
        title: 'Cek Aksi Korporasi Terdekat',
        desc: 'Pastikan jadwal ex-dividen, rilis laporan keuangan, RUPS, right issue, atau stock split di BEI.',
      },
      entry_target_sl: {
        title: 'Tentukan Entry, Target & Stop-Loss',
        desc: 'Catat harga pasti dan pastikan rasio Reward-to-Risk minimal 1:1,5 setelah fee 0,15% / 0,25%.',
      },
      risk_limit: {
        title: 'Jaga Risiko Sesuai Batas',
        desc: 'Batasi rugi maksimal 1%–2% dari modal per transaksi memakai lot bulat (1 lot = 100 lembar).',
      },
      virtual_practice: {
        title: 'Uji di Virtual Trading Stockbit Dulu',
        desc: 'Latih setup tersebut di akun virtual Rp 100 juta Stockbit sebelum menempatkan order uang asli.',
      },
    },

    journalTitle: 'Jurnal Kesalahan & Emosi Trading',
    journalSubtitle: 'Catat keputusan secara pribadi di browser Anda',
    journalTradeType: 'Tipe Transaksi',
    journalTypeVirtual: 'Virtual',
    journalTypeReal: 'Asli',
    journalTypeSkipped: 'Dilewati',
    journalTagLabel: 'Tag Perilaku',
    journalOutcomeLabel: 'Hasil',
    journalRLabel: 'R-Multiple',
    journalRPlaceholder: 'mis. 1.5 atau -1',
    journalEmotionLabel: 'Emosi yang Dirasakan',
    journalEmotionPlaceholder: 'mis. Tenang, cemas takut ketinggalan, tidak sabar...',
    journalLessonLabel: 'Satu Pelajaran Didapat',
    journalLessonPlaceholder: 'Apa yang akan diulang atau dihindari berikutnya?',
    journalSaveBtn: 'Simpan ke Jurnal',
    journalEmpty: 'Belum ada catatan jurnal. Melacak perilaku jauh lebih penting daripada keberuntungan.',
    journalClearAll: 'Hapus Semua',
    journalDelete: 'Hapus',
    journalAnalyticsTitle: 'Analitik Jurnal Trading',
    journalStatWinRate: 'Win Rate',
    journalStatAvgR: 'Rata2 R',
    journalStatProfitFactor: 'Profit Factor',
    journalStatExpectancy: 'Ekspektansi',
    journalStatTopMistake: 'Kesalahan Utama',
    journalStatNone: '—',
    journalOutcomes: {
      open: 'Terbuka',
      win: 'Menang',
      loss: 'Kalah',
      breakeven: 'Impas',
    },
    mistakeTags: {
      followed_plan: 'Sesuai Rencana',
      skipped_wisely: 'Dilewati dengan Bijak',
      fomo: 'FOMO',
      revenge_trade: 'Revenge Trade',
      news_chasing: 'Mengejar Berita',
      moved_stop_loss: 'Menggeser Stop-Loss',
      oversized_lot: 'Lot Terlalu Besar',
    },

    exportJsonBtn: 'Ekspor JSON',
    importJsonBtn: 'Impor JSON',
    importSuccess: 'Data berhasil diimpor.',
    importInvalid: 'File JSON cadangan tidak valid.',

    sourcesLabel: 'Sumber',
    noSources: 'Tidak ada tautan eksternal yang dikembalikan untuk respons ini.',
    errorTitle: 'Permintaan tidak dapat diselesaikan',
    retryBtn: 'Coba Lagi',
    updatedAt: 'Diperbarui',
    activeTickerPrefix: 'Saham Aktif',
    apiErrorRateLimit: 'Batas permintaan tercapai. Tunggu sebentar lalu coba lagi.',
    apiErrorOllamaOffline: 'Menggunakan analisis kuantitatif bawaan berdasarkan data publik BEI.',
    apiErrorGeneric: 'Belum dapat terhubung ke layanan saat ini. Silakan coba lagi.',

    wlTitle: 'Watchlist BEI',
    wlSubtitle: 'Harga, rasio valuasi, status tren teknikal & pergerakan harga 20 hari',
    wlAddPlaceholder: 'Tambah kode (GOTO, ANTM, UNVR)...',
    wlAddBtn: 'Tambah',
    wlRefreshBtn: 'Segarkan',
    wlAlreadyAdded: 'Sudah ada di watchlist Anda.',
    wlEmptyTitle: 'Watchlist masih kosong',
    wlEmptyDesc: 'Tambahkan kode saham BEI di atas untuk memantau harga, RSI, moving average, dan rasio valuasi berdampingan.',
    wlFilterAll: 'Semua',
    wlFilterOversold: 'RSI < 35',
    wlFilterOverbought: 'RSI > 65',
    wlFilterAboveMa200: 'Di Atas MA200',
    wlFilterHighYield: 'Yield ≥ 5%',
    wlSearchFilter: 'Saring daftar...',
    wlColStock: 'Emiten',
    wlColPrice: 'Harga',
    wlColChange: 'Perubahan',
    wlColTrend: 'Tren 20H',
    wlColRsi: 'RSI (14)',
    wlColPe: 'P/E',
    wlColPbv: 'P/BV',
    wlColRoe: 'ROE',
    wlColYield: 'Yield Div',
    wlColTarget: 'Target Beli',
    wlCol52w: 'Rentang 52M',
    wlColActions: 'Buka',
    wlAboveMa200: 'Di Atas MA200',
    wlBelowMa200: 'Di Bawah MA200',
    wlTargetHit: 'Capai Target',
    wlTargetDistBelow: '{pct}% di bawah',
    wlTargetDistAbove: '{pct}% di atas',
    wlSetTargetPlaceholder: 'Target IDR',
    wlTargetAria: 'Target harga beli untuk {symbol}',
    wlSparklineAria: 'Grafik tren 20 hari untuk {symbol}',
    wlOpenChart: 'Grafik',
    wlOpenFund: 'Fundamental',
    wlOpenBrains: '3 Otak',
    wlRemove: 'Hapus',
    wlResetDefaults: 'Reset Default',
    wlSummaryCount: 'Dipantau',
    wlSummaryUp: 'Menguat',
    wlSummaryDown: 'Melemah',
    wlSummaryAvgYield: 'Rata2 Yield',
    wlMissingNote: 'Data belum ditemukan untuk:',
    wlQuickAddLabel: 'Tambah cepat:',

    chartModeInteractive: 'Grafik Interaktif',
    chartModeTv: 'Embed TradingView',
    chartSubtitleInteractive: 'Candlestick, Volume, EMA 20/50/200 & area zona AI',
    analystTitle: 'Analis Grafik AI',
    analystSubtitle: 'Bacaan aksi harga OHLCV & zona',
    analystOpenBtn: 'Analis AI',
    analystCollapse: 'Tutup panel',
    analystRunBtn: 'Analisis Grafik Saat Ini',
    analystAnalyzing: 'Memeriksa struktur grafik...',
    analystAutoRefresh: 'Muat ulang otomatis',
    analystSnapshotToggle: 'Snapshot',
    analystUploadBtn: 'Unggah Gambar Grafik',
    analystUploadClear: 'Hapus gambar',
    analystUploadInvalid: 'Pilih gambar PNG, JPEG, atau WebP di bawah 2 MB.',
    analystUploadReady: 'Gambar grafik terpasang',
    analystMtfTitle: 'Keselarasan Tren Multi-Timeframe',
    analystEmptyTitle: 'Siap membaca grafik ini',
    analystEmptyDesc:
      'Jalankan Analis Grafik AI untuk memeriksa arah tren, rentang support/resistance, dan reaksi candle pada data OHLCV aktif.',
    analystCandlesLabel: 'candle',
    analystVisionUsed: 'Visi',
    analystCardTrend: 'Arah Tren',
    analystTrendUp: 'Uptrend',
    analystTrendDown: 'Downtrend',
    analystTrendSideways: 'Sideways / Range',
    analystStrength: 'Kekuatan',
    analystMaAlignment: 'Moving Average',
    analystCardZones: 'Zona Penting',
    analystPlotZones: 'Gambar di Grafik',
    analystClearZones: 'Hapus Zona',
    analystZoneSupport: 'Support',
    analystZoneResistance: 'Resistance',
    analystZoneSupply: 'Supply',
    analystZoneDemand: 'Demand',
    analystCardReaction: 'Reaksi Candle',
    analystVolumeLabel: 'Volume',
    analystCardSummary: 'Kesimpulan & Catatan Pemula',
    analystConfirm: 'Terkonfirmasi jika',
    analystInvalidate: 'Batal jika',
    analystBeginnerTip: 'Catatan Pemula',
    analystEduNote:
      'Hanya bacaan edukasi grafik — bukan sinyal beli/jual pasti atau saran keuangan.',
  },
};

export function formatTemplate(template: string, vars: Record<string, string | number>): string {
  return Object.entries(vars).reduce(
    (acc, [key, value]) => acc.replaceAll(`{${key}}`, String(value)),
    template
  );
}
