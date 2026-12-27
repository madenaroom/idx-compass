import type { JournalEntry, MistakeTag, StanceType } from '../types/idx.ts';

export const IDX_SHARES_PER_LOT = 100;
export const STOCKBIT_BUY_FEE_RATE = 0.0015; // 0.15% buy fee
export const STOCKBIT_SELL_FEE_RATE = 0.0025; // 0.25% sell fee (includes 0.1% final tax + levy + VAT)
export const MIN_FAVORABLE_RR = 1.5;

export interface NormalizedTicker {
  symbol: string;
  yahooTicker: string;
  tradingViewSymbol: string;
  isValid: boolean;
}

/**
 * Normalizes user input such as "bbca", "BBCA.JK", "IDX:BBRI" into canonical IDX stock formats.
 * Rejects warrant/rights suffixes (e.g. BBCA-W, BBCA-R) and trailing numeric series (e.g. BUMI2).
 */
export function normalizeIdxTicker(raw: string): NormalizedTicker {
  const invalid: NormalizedTicker = {
    symbol: '',
    yahooTicker: '',
    tradingViewSymbol: '',
    isValid: false,
  };
  const trimmed = (raw || '').trim().toUpperCase();
  if (!trimmed) return invalid;

  const stripped = trimmed.replace(/^IDX:/, '').replace(/\.JK$/, '');
  // Reject explicit warrants/rights/hyphens or unexpected characters
  if (/[-/]/.test(stripped)) return invalid;

  const isValid = /^[A-Z]{4}$/.test(stripped) || /^[A-Z]{3,5}$/.test(stripped);
  if (!isValid) return invalid;

  return {
    symbol: stripped,
    yahooTicker: `${stripped}.JK`,
    tradingViewSymbol: `IDX:${stripped}`,
    isValid: true,
  };
}

/**
 * Standard IDX tick size fractions (Fraksi Harga BEI).
 */
export function getIdxTickSize(price: number): number {
  if (price < 200) return 1;
  if (price < 500) return 2;
  if (price < 2000) return 5;
  if (price < 5000) return 10;
  return 25;
}

export function roundUpToIdxTick(price: number): number {
  if (!Number.isFinite(price) || price <= 0) return 0;
  const tick = getIdxTickSize(price);
  return Math.ceil(price / tick) * tick;
}

export function roundDownToIdxTick(price: number): number {
  if (!Number.isFinite(price) || price <= 0) return 0;
  const tick = getIdxTickSize(price);
  return Math.floor(price / tick) * tick;
}

export function isOnIdxTick(price: number): boolean {
  if (!Number.isFinite(price) || price < 50) return false;
  const tick = getIdxTickSize(price);
  return Math.abs(price % tick) < 1e-9;
}

export interface LotCalcInput {
  accountCapital: number;
  riskPercent: number;
  entryPrice: number;
  targetPrice: number;
  stopLossPrice: number;
}

export interface LotCalcResult {
  isValid: boolean;
  validationError:
    | 'missing_values'
    | 'risk_out_of_range'
    | 'stop_above_entry'
    | 'target_below_entry'
    | 'capital_too_low'
    | null;
  offTickWarning: boolean;
  maxRiskAmount: number;
  riskPerShareWithFees: number;
  rawLotsByRisk: number;
  rawLotsByCapital: number;
  recommendedLots: number;
  totalShares: number;
  grossBuyValue: number;
  buyFee: number;
  totalBuyCost: number;
  grossTargetValue: number;
  targetSellFee: number;
  netProfitAtTarget: number;
  netReturnPercent: number;
  grossStopValue: number;
  stopSellFee: number;
  netLossAtStop: number;
  netLossPercentOfAccount: number;
  breakevenPrice: number;
  breakevenTickPrice: number;
  rewardToRiskRatio: number;
  isRiskRewardFavorable: boolean;
  partialTpSplit: {
    tp1Lots: number;
    tp2Lots: number;
    tp1Price: number;
    tp1NetProfit: number;
    combinedNetProfit: number;
  } | null;
}

/**
 * Calculates IDX position sizing (1 lot = 100 shares) including Stockbit 0.15% buy fee
 * and 0.25% sell fee (covers IDX/KPEI/KSEI levy, VAT, and 0.1% final sell tax).
 */
export function calculateIdxPosition(input: LotCalcInput): LotCalcResult {
  const empty: LotCalcResult = {
    isValid: false,
    validationError: 'missing_values',
    offTickWarning: false,
    maxRiskAmount: 0,
    riskPerShareWithFees: 0,
    rawLotsByRisk: 0,
    rawLotsByCapital: 0,
    recommendedLots: 0,
    totalShares: 0,
    grossBuyValue: 0,
    buyFee: 0,
    totalBuyCost: 0,
    grossTargetValue: 0,
    targetSellFee: 0,
    netProfitAtTarget: 0,
    netReturnPercent: 0,
    grossStopValue: 0,
    stopSellFee: 0,
    netLossAtStop: 0,
    netLossPercentOfAccount: 0,
    breakevenPrice: 0,
    breakevenTickPrice: 0,
    rewardToRiskRatio: 0,
    isRiskRewardFavorable: false,
    partialTpSplit: null,
  };

  const { accountCapital, riskPercent, entryPrice, targetPrice, stopLossPrice } = input;
  if (
    !Number.isFinite(accountCapital) ||
    !Number.isFinite(riskPercent) ||
    !Number.isFinite(entryPrice) ||
    !Number.isFinite(targetPrice) ||
    !Number.isFinite(stopLossPrice) ||
    accountCapital <= 0 ||
    riskPercent <= 0 ||
    entryPrice <= 0 ||
    targetPrice <= 0 ||
    stopLossPrice <= 0
  ) {
    return empty;
  }

  if (riskPercent > 100) {
    return { ...empty, validationError: 'risk_out_of_range' };
  }

  if (stopLossPrice >= entryPrice) {
    return { ...empty, validationError: 'stop_above_entry' };
  }

  if (targetPrice <= entryPrice) {
    return { ...empty, validationError: 'target_below_entry' };
  }

  const offTickWarning =
    !isOnIdxTick(entryPrice) || !isOnIdxTick(stopLossPrice) || !isOnIdxTick(targetPrice);

  const maxRiskAmount = accountCapital * (riskPercent / 100);
  const buyCostPerShare = entryPrice * (1 + STOCKBIT_BUY_FEE_RATE);
  const netStopPerShare = stopLossPrice * (1 - STOCKBIT_SELL_FEE_RATE);
  const netTargetPerShare = targetPrice * (1 - STOCKBIT_SELL_FEE_RATE);

  const riskPerShareWithFees = buyCostPerShare - netStopPerShare;
  const rewardPerShareWithFees = netTargetPerShare - buyCostPerShare;

  const costPerLot = buyCostPerShare * IDX_SHARES_PER_LOT;
  const riskPerLot = riskPerShareWithFees * IDX_SHARES_PER_LOT;

  const rawLotsByRisk = Math.floor(maxRiskAmount / riskPerLot);
  const rawLotsByCapital = Math.floor(accountCapital / costPerLot);
  const recommendedLots = Math.max(0, Math.min(rawLotsByRisk, rawLotsByCapital));

  const breakevenPrice = buyCostPerShare / (1 - STOCKBIT_SELL_FEE_RATE);
  const breakevenTickPrice = roundUpToIdxTick(breakevenPrice);
  const rewardToRiskRatio = riskPerShareWithFees > 0 ? rewardPerShareWithFees / riskPerShareWithFees : 0;

  if (recommendedLots < 1) {
    return {
      ...empty,
      validationError: 'capital_too_low',
      offTickWarning,
      maxRiskAmount,
      riskPerShareWithFees,
      rawLotsByRisk,
      rawLotsByCapital,
      breakevenPrice,
      breakevenTickPrice,
      rewardToRiskRatio,
      isRiskRewardFavorable: rewardToRiskRatio >= MIN_FAVORABLE_RR,
    };
  }

  const totalShares = recommendedLots * IDX_SHARES_PER_LOT;
  const grossBuyValue = totalShares * entryPrice;
  const buyFee = grossBuyValue * STOCKBIT_BUY_FEE_RATE;
  const totalBuyCost = grossBuyValue + buyFee;

  const grossTargetValue = totalShares * targetPrice;
  const targetSellFee = grossTargetValue * STOCKBIT_SELL_FEE_RATE;
  const netProfitAtTarget = grossTargetValue - targetSellFee - totalBuyCost;
  const netReturnPercent = (netProfitAtTarget / totalBuyCost) * 100;

  const grossStopValue = totalShares * stopLossPrice;
  const stopSellFee = grossStopValue * STOCKBIT_SELL_FEE_RATE;
  const netLossAtStop = grossStopValue - stopSellFee - totalBuyCost;
  const netLossPercentOfAccount = (Math.abs(netLossAtStop) / accountCapital) * 100;

  // Partial 50/50 take profit plan (Intermediate helper)
  let partialTpSplit: LotCalcResult['partialTpSplit'] = null;
  if (recommendedLots >= 2) {
    const tp1Lots = Math.floor(recommendedLots / 2);
    const tp2Lots = recommendedLots - tp1Lots;
    const tp1Price = roundUpToIdxTick(entryPrice + (targetPrice - entryPrice) * 0.5);
    const tp1Shares = tp1Lots * IDX_SHARES_PER_LOT;
    const tp2Shares = tp2Lots * IDX_SHARES_PER_LOT;
    const tp1NetProfit =
      tp1Shares * tp1Price * (1 - STOCKBIT_SELL_FEE_RATE) - tp1Shares * buyCostPerShare;
    const tp2NetProfit =
      tp2Shares * targetPrice * (1 - STOCKBIT_SELL_FEE_RATE) - tp2Shares * buyCostPerShare;
    partialTpSplit = {
      tp1Lots,
      tp2Lots,
      tp1Price,
      tp1NetProfit,
      combinedNetProfit: tp1NetProfit + tp2NetProfit,
    };
  }

  return {
    isValid: true,
    validationError: null,
    offTickWarning,
    maxRiskAmount,
    riskPerShareWithFees,
    rawLotsByRisk,
    rawLotsByCapital,
    recommendedLots,
    totalShares,
    grossBuyValue,
    buyFee,
    totalBuyCost,
    grossTargetValue,
    targetSellFee,
    netProfitAtTarget,
    netReturnPercent,
    grossStopValue,
    stopSellFee,
    netLossAtStop,
    netLossPercentOfAccount,
    breakevenPrice,
    breakevenTickPrice,
    rewardToRiskRatio,
    isRiskRewardFavorable: rewardToRiskRatio >= MIN_FAVORABLE_RR,
    partialTpSplit,
  };
}

export interface AutoRejectionBand {
  limitPercent: number;
  araPrice: number;
  arbPrice: number;
  tickSize: number;
  isFca: boolean;
}

/**
 * Computes illustrative IDX Auto Rejection (ARA / ARB) price limits under standard symmetric tiers
 * or Watchlist / Papan Pemantauan Khusus (FCA) ±10% limits.
 */
export function calculateAraArbBand(referencePrice: number, isFca = false): AutoRejectionBand | null {
  if (!Number.isFinite(referencePrice) || referencePrice < 50) {
    return null;
  }

  let limitPercent = 20;
  if (isFca) {
    limitPercent = 10;
  } else if (referencePrice <= 200) {
    limitPercent = 35;
  } else if (referencePrice <= 5000) {
    limitPercent = 25;
  }

  const tickSize = getIdxTickSize(referencePrice);
  const rawAra = referencePrice * (1 + limitPercent / 100);
  const rawArb = referencePrice * (1 - limitPercent / 100);

  const araTick = getIdxTickSize(rawAra);
  const arbTick = getIdxTickSize(rawArb);

  const araPrice = Math.floor(rawAra / araTick) * araTick;
  const arbPrice = Math.max(isFca ? 1 : 50, Math.ceil(rawArb / arbTick) * arbTick);

  return {
    limitPercent,
    araPrice,
    arbPrice,
    tickSize,
    isFca,
  };
}

export type MarketSessionState =
  | 'session_1'
  | 'break'
  | 'session_2'
  | 'pre_open'
  | 'closing_auction'
  | 'post_market'
  | 'holiday'
  | 'closed';

export interface IdxMarketClock {
  state: MarketSessionState;
  wibTime: string;
  witaTime: string;
  dayName: string;
  isRegularHours: boolean;
}

// Key annual Indonesia national exchange holidays (YYYY-MM-DD in WIB)
const IDX_HOLIDAYS = new Set<string>([
  '2025-01-01',
  '2025-01-27',
  '2025-01-29',
  '2025-03-31',
  '2025-04-01',
  '2025-04-18',
  '2025-05-01',
  '2025-05-12',
  '2025-05-29',
  '2025-06-06',
  '2025-08-17',
  '2025-12-25',
  '2026-01-01',
  '2026-01-16',
  '2026-02-17',
  '2026-03-19',
  '2026-03-20',
  '2026-04-03',
  '2026-05-01',
  '2026-05-14',
  '2026-05-27',
  '2026-06-01',
  '2026-06-16',
  '2026-08-17',
  '2026-08-25',
  '2026-12-25',
]);

/**
 * Evaluates current IDX regular trading session using Asia/Jakarta (WIB, UTC+7)
 * and Asia/Makassar (WITA, UTC+8).
 */
export function getIdxMarketClock(now: Date = new Date()): IdxMarketClock {
  const wibFormatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const witaFormatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Makassar',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const dayFormatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Jakarta',
    weekday: 'short',
  });
  const dateFormatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });

  const wibTime = wibFormatter.format(now);
  const witaTime = witaFormatter.format(now);
  const dayName = dayFormatter.format(now);
  const wibDate = dateFormatter.format(now);

  const [hh, mm] = wibTime.split(':').map(Number);
  const minutes = hh * 60 + mm;

  const isWeekend = dayName === 'Sat' || dayName === 'Sun';
  if (isWeekend) {
    return { state: 'closed', wibTime, witaTime, dayName, isRegularHours: false };
  }

  if (IDX_HOLIDAYS.has(wibDate)) {
    return { state: 'holiday', wibTime, witaTime, dayName, isRegularHours: false };
  }

  const isFriday = dayName === 'Fri';
  const s1End = isFriday ? 11 * 60 + 30 : 12 * 60;
  const s2Start = isFriday ? 14 * 60 : 13 * 60 + 30;
  const closingStart = 15 * 60 + 50;
  const close = 16 * 60;
  const postEnd = 16 * 60 + 15;

  let state: MarketSessionState = 'closed';
  let isRegularHours = false;

  if (minutes >= 8 * 60 + 45 && minutes < 9 * 60) {
    state = 'pre_open';
  } else if (minutes >= 9 * 60 && minutes < s1End) {
    state = 'session_1';
    isRegularHours = true;
  } else if (minutes >= s1End && minutes < s2Start) {
    state = 'break';
  } else if (minutes >= s2Start && minutes < closingStart) {
    state = 'session_2';
    isRegularHours = true;
  } else if (minutes >= closingStart && minutes < close) {
    state = 'closing_auction';
    isRegularHours = true;
  } else if (minutes >= close && minutes < postEnd) {
    state = 'post_market';
  }

  return { state, wibTime, witaTime, dayName, isRegularHours };
}

/**
 * Formats Indonesian Rupiah cleanly with dot thousand separators.
 */
export function formatIdr(amount: number, showDecimals = false): string {
  if (!Number.isFinite(amount)) return 'Rp 0';
  const rounded = showDecimals ? amount : Math.round(amount);
  const abs = Math.abs(rounded);
  const formatted = new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(abs);
  return `${rounded < 0 ? '-' : ''}Rp ${formatted}`;
}

/**
 * Validates grounding URLs to block javascript:/data: or malformed schemes.
 */
export function isSafeHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Tallies stance distribution across AI Trader Brains.
 */
export function tallyBrainStances(stances: StanceType[]): {
  bullish: number;
  neutral: number;
  bearish: number;
  majority: StanceType | 'split';
} {
  let bullish = 0;
  let neutral = 0;
  let bearish = 0;
  for (const s of stances) {
    if (s === 'bullish') bullish++;
    else if (s === 'neutral') neutral++;
    else if (s === 'bearish') bearish++;
  }
  const max = Math.max(bullish, neutral, bearish);
  if (max === 0) return { bullish, neutral, bearish, majority: 'split' };
  const winners = [
    bullish === max ? 'bullish' : null,
    neutral === max ? 'neutral' : null,
    bearish === max ? 'bearish' : null,
  ].filter(Boolean) as StanceType[];

  return {
    bullish,
    neutral,
    bearish,
    majority: winners.length === 1 ? winners[0] : 'split',
  };
}

export interface JournalAnalytics {
  totalEntries: number;
  closedTrades: number;
  wins: number;
  losses: number;
  winRatePct: number | null;
  avgRMultiple: number | null;
  profitFactor: number | null;
  expectancyR: number | null;
  topMistakeTag: MistakeTag | null;
}

/**
 * Computes expectancy, win rate, profit factor, and most frequent behavior mistake tag from journal entries.
 */
export function computeJournalAnalytics(entries: JournalEntry[]): JournalAnalytics {
  const closed = entries.filter((e) => e.outcome === 'win' || e.outcome === 'loss');
  const wins = closed.filter((e) => e.outcome === 'win');
  const losses = closed.filter((e) => e.outcome === 'loss');
  const winRatePct = closed.length > 0 ? (wins.length / closed.length) * 100 : null;

  const rValues = entries
    .map((e) => e.rMultiple)
    .filter((r): r is number => typeof r === 'number' && Number.isFinite(r));
  const avgRMultiple =
    rValues.length > 0 ? rValues.reduce((acc, r) => acc + r, 0) / rValues.length : null;

  const grossWinR = rValues.filter((r) => r > 0).reduce((a, b) => a + b, 0);
  const grossLossR = Math.abs(rValues.filter((r) => r < 0).reduce((a, b) => a + b, 0));
  const profitFactor = grossLossR > 0 ? grossWinR / grossLossR : grossWinR > 0 ? Infinity : null;

  const expectancyR =
    closed.length > 0 && rValues.length > 0
      ? (() => {
          const winRs = wins.map((w) => w.rMultiple).filter((r): r is number => typeof r === 'number' && Number.isFinite(r));
          const lossRs = losses.map((l) => l.rMultiple).filter((r): r is number => typeof r === 'number' && Number.isFinite(r));
          if (winRs.length === 0 && lossRs.length === 0) return avgRMultiple;
          const pWin = wins.length / closed.length;
          const pLoss = losses.length / closed.length;
          const avgW = winRs.length ? winRs.reduce((a, b) => a + b, 0) / winRs.length : 0;
          const avgL = lossRs.length ? Math.abs(lossRs.reduce((a, b) => a + b, 0) / lossRs.length) : 0;
          return pWin * avgW - pLoss * avgL;
        })()
      : null;

  const mistakeCounts = new Map<MistakeTag, number>();
  for (const e of entries) {
    if (e.tag !== 'followed_plan' && e.tag !== 'skipped_wisely') {
      mistakeCounts.set(e.tag, (mistakeCounts.get(e.tag) ?? 0) + 1);
    }
  }
  let topMistakeTag: MistakeTag | null = null;
  let topCount = 0;
  for (const [tag, count] of mistakeCounts.entries()) {
    if (count > topCount) {
      topCount = count;
      topMistakeTag = tag;
    }
  }

  return {
    totalEntries: entries.length,
    closedTrades: closed.length,
    wins: wins.length,
    losses: losses.length,
    winRatePct,
    avgRMultiple,
    profitFactor: profitFactor !== null && Number.isFinite(profitFactor) ? profitFactor : null,
    expectancyR,
    topMistakeTag,
  };
}
