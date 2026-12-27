export type Language = 'en' | 'id';

export type MainTab = 'chart' | 'watchlist' | 'fundamentals' | 'brains';

export type ChartTimeframe = '5' | '15' | '60' | '240' | 'D' | 'W';

export type BrainId = 'brain_a' | 'brain_b' | 'brain_c';

export type AnswerMode = 'simple' | 'detailed';

export type ExperienceLevel = 'beginner' | 'intermediate' | 'expert';

export type StanceType = 'bullish' | 'neutral' | 'bearish';

export type DataSourceMode = 'ai' | 'quantitative_fallback';

export interface OllamaSettings {
  baseUrl: string;
  model: string;
  concurrency: 1 | 2;
}

export interface OllamaStatusResponse {
  connected: boolean;
  baseUrl: string;
  models: string[];
  connectionMode?: 'browser_direct' | 'server_proxy';
  errorKind?: 'invalid_url' | 'cors_or_blocked' | 'unreachable' | 'http_error';
  error?: string;
}

export interface OllamaClientJob {
  kind:
    | 'chart_intel'
    | 'fundamentals'
    | 'brain_analyze'
    | 'brains_consensus'
    | 'coach_lesson'
    | 'coach_grade'
    | 'chart_analyst';
  systemInstruction: string;
  userPrompt: string;
  schema: Record<string, unknown>;
  imageBase64?: string | null;
}

export interface GroundingSource {
  url: string;
  title: string;
}

export interface ChartIntelHeadline {
  title: string;
  summary: string;
  category: 'headline' | 'catalyst' | 'dividend' | 'earnings' | 'technical';
  date: string;
}

export interface ChartIntelResponse {
  ticker: string;
  summary: string;
  lastQuotedNote: string;
  headlines: ChartIntelHeadline[];
  catalysts: string[];
  upcomingCorporateActions: string[];
  supportResistance: {
    supportLevels: string[];
    resistanceLevels: string[];
    context: string;
  };
  sources: GroundingSource[];
  sourceMode: DataSourceMode;
  fetchedAt: string;
}

export interface FundamentalMetricItem {
  key: string;
  label: string;
  value: string;
  verified: boolean;
  asOf: string;
  sourceName: string;
  tutorNote: string;
  assessment: 'strong' | 'moderate' | 'caution' | 'unverified';
}

export interface FundamentalsResponse {
  ticker: string;
  companyName: string;
  sector: string;
  overview: string;
  metrics: FundamentalMetricItem[];
  sectorLens: string;
  redFlags: string[];
  watchlistPoints: string[];
  sources: GroundingSource[];
  sourceMode: DataSourceMode;
  fetchedAt: string;
}

export interface BrainAnalysis {
  brainId: BrainId;
  brainName: string;
  stance: StanceType;
  stanceLabel: string;
  headline: string;
  thesis: string;
  keyMetricsCited: string[];
  bullPoints: string[];
  bearPoints: string[];
  entryCondition: string;
  invalidationTrigger: string;
  riskWarning: string;
  dataToChangeMind: string;
  sources: GroundingSource[];
  sourceMode: DataSourceMode;
  fetchedAt: string;
}

export interface ConsensusSummary {
  agreements: string[];
  clashes: string[];
  pivotalDataPoint: string;
  overallTone: string;
  sourceMode: DataSourceMode;
}

export interface CoachLessonResponse {
  topic: string;
  title: string;
  simpleExplanation: string;
  idxExample: string;
  keyTakeaways: string[];
  commonMistake: string;
  practiceQuestion: {
    prompt: string;
    options: string[];
    correctIndex: number;
    hint: string;
  };
  sources: GroundingSource[];
  sourceMode: DataSourceMode;
  fetchedAt: string;
}

export interface CoachGradeResponse {
  isCorrect: boolean;
  scoreLabel: string;
  explanation: string;
  whatYouMissed: string;
  nextHabit: string;
  sourceMode: DataSourceMode;
}

export type MistakeTag =
  | 'followed_plan'
  | 'skipped_wisely'
  | 'fomo'
  | 'revenge_trade'
  | 'news_chasing'
  | 'moved_stop_loss'
  | 'oversized_lot';

export type TradeOutcome = 'win' | 'loss' | 'breakeven' | 'open';

export interface JournalEntry {
  id: string;
  ticker: string;
  tradeType: 'virtual' | 'real' | 'skipped';
  tag: MistakeTag;
  emotion: string;
  lesson: string;
  outcome?: TradeOutcome;
  rMultiple?: number;
  createdAt: string;
}

export interface StockMeta {
  symbol: string;
  name: string;
  sectorEn: string;
  sectorId: string;
}

export interface WatchlistStockItem {
  symbol: string;
  yahooTicker: string;
  tradingViewSymbol: string;
  companyName: string;
  sector: string;
  close: number | null;
  changePct: number | null;
  changeAbs: number | null;
  volume: number | null;
  marketCap: number | null;
  peRatio: number | null;
  pbv: number | null;
  roe: number | null;
  der: number | null;
  dividendYield: number | null;
  revenueGrowth: number | null;
  epsGrowth: number | null;
  rsi14: number | null;
  sma20: number | null;
  sma50: number | null;
  sma200: number | null;
  high52w: number | null;
  low52w: number | null;
  sparkline: number[];
  fetchedAt: string;
}

export interface WatchlistResponse {
  items: WatchlistStockItem[];
  fetchedAt: string;
  missingSymbols: string[];
}

export interface OhlcvCandle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface SwingPoint {
  index: number;
  time: number;
  price: number;
  type: 'high' | 'low';
}

export interface VolumeSpike {
  index: number;
  time: number;
  volume: number;
  avgVolume: number;
  ratio: number;
  direction: 'up' | 'down';
}

export type CandlePatternType =
  | 'doji'
  | 'bullish_pin_bar'
  | 'bearish_pin_bar'
  | 'bullish_engulfing'
  | 'bearish_engulfing'
  | 'inside_bar'
  | 'breakout_up'
  | 'breakout_down';

export interface DetectedCandlePattern {
  time: number;
  pattern: CandlePatternType;
  price: number;
  volumeConfirmed: boolean;
}

export interface OhlcvEmaSummary {
  ema20: number | null;
  ema50: number | null;
  ema200: number | null;
}

export interface OhlcvResponse {
  ticker: string;
  yahooTicker: string;
  timeframe: ChartTimeframe;
  candles: OhlcvCandle[];
  emaSeries: {
    ema20: Array<number | null>;
    ema50: Array<number | null>;
    ema200: Array<number | null>;
  };
  latestEmas: OhlcvEmaSummary;
  atr14: number | null;
  swingHighs: SwingPoint[];
  swingLows: SwingPoint[];
  volumeSpikes: VolumeSpike[];
  detectedPatterns: DetectedCandlePattern[];
  lastPrice: number | null;
  prevClose: number | null;
  changePct: number | null;
  fetchedAt: string;
}

export type TrendRegime = 'uptrend' | 'downtrend' | 'sideways';

export type ZoneType = 'support' | 'resistance' | 'supply' | 'demand';

export interface ChartAnalystZone {
  type: ZoneType;
  lowPrice: number;
  highPrice: number;
  label: string;
  strength: string;
}

export interface MultiTimeframeBiasItem {
  timeframe: ChartTimeframe;
  regime: TrendRegime;
  lastClose: number | null;
}

export interface ChartAnalystResponse {
  ticker: string;
  timeframe: ChartTimeframe;
  language: Language;
  usedSnapshot: boolean;
  sourceMode: DataSourceMode;
  trendDirection: {
    regime: TrendRegime;
    structureLabel: string;
    strength: string;
    maAlignment: string;
    explanation: string;
  };
  keyZones: {
    zones: ChartAnalystZone[];
    note: string;
  };
  candleReaction: {
    headline: string;
    patternsDetected: Array<{
      name: string;
      location: string;
      interpretation: string;
      volumeConfirmation: string;
    }>;
    volumeAssessment: string;
  };
  summary: {
    bias: string;
    confirmCondition: string;
    invalidationCondition: string;
    beginnerTipTitle: string;
    beginnerTip: string;
  };
  candleCountAnalyzed: number;
  analyzedAt: string;
}
