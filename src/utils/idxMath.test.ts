import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeIdxTicker,
  calculateIdxPosition,
  calculateAraArbBand,
  getIdxMarketClock,
  isSafeHttpUrl,
  tallyBrainStances,
  roundUpToIdxTick,
  roundDownToIdxTick,
  isOnIdxTick,
  computeJournalAnalytics,
} from './idxMath.ts';

test('normalizeIdxTicker converts valid IDX formats and rejects warrants/digits', () => {
  assert.deepEqual(normalizeIdxTicker('bbca'), {
    symbol: 'BBCA',
    yahooTicker: 'BBCA.JK',
    tradingViewSymbol: 'IDX:BBCA',
    isValid: true,
  });
  assert.deepEqual(normalizeIdxTicker('  bbri.jk '), {
    symbol: 'BBRI',
    yahooTicker: 'BBRI.JK',
    tradingViewSymbol: 'IDX:BBRI',
    isValid: true,
  });
  assert.deepEqual(normalizeIdxTicker('IDX:TLKM'), {
    symbol: 'TLKM',
    yahooTicker: 'TLKM.JK',
    tradingViewSymbol: 'IDX:TLKM',
    isValid: true,
  });
  assert.equal(normalizeIdxTicker('BBCA-W').isValid, false);
  assert.equal(normalizeIdxTicker('BBCA-R').isValid, false);
  assert.equal(normalizeIdxTicker('BUMI2').isValid, false);
  assert.equal(normalizeIdxTicker('12').isValid, false);
  assert.equal(normalizeIdxTicker('').isValid, false);
});

test('IDX tick rounding helpers follow exchange price fractions', () => {
  assert.equal(roundUpToIdxTick(9512), 9525);
  assert.equal(roundDownToIdxTick(9512), 9500);
  assert.equal(roundUpToIdxTick(1001), 1005);
  assert.equal(isOnIdxTick(9500), true);
  assert.equal(isOnIdxTick(9512), false);
});

test('calculateIdxPosition computes whole lots, Stockbit fees, partial TP, and R:R accurately', () => {
  const result = calculateIdxPosition({
    accountCapital: 10_000_000,
    riskPercent: 1.5,
    entryPrice: 9500,
    targetPrice: 10500,
    stopLossPrice: 9200,
  });

  assert.equal(result.isValid, true);
  assert.equal(result.offTickWarning, false);
  assert.equal(result.maxRiskAmount, 150_000);
  assert.equal(result.recommendedLots, 4);
  assert.equal(result.totalShares, 400);
  assert.equal(result.grossBuyValue, 3_800_000);
  assert.equal(Math.round(result.buyFee), 5700);
  assert.equal(Math.round(result.totalBuyCost), 3_805_700);
  assert.equal(Math.round(result.netProfitAtTarget), 383_800);
  assert.equal(result.isRiskRewardFavorable, true);
  assert.ok(result.rewardToRiskRatio > 2.8 && result.rewardToRiskRatio < 2.9);
  assert.ok(result.breakevenTickPrice >= result.breakevenPrice);
  assert.ok(result.partialTpSplit);
  assert.equal(result.partialTpSplit.tp1Lots, 2);
  assert.equal(result.partialTpSplit.tp2Lots, 2);
});

test('calculateIdxPosition rejects risk > 100%, flags off-tick prices, and flags invalid stops', () => {
  const highRisk = calculateIdxPosition({
    accountCapital: 20_000_000,
    riskPercent: 120,
    entryPrice: 5000,
    targetPrice: 5500,
    stopLossPrice: 4800,
  });
  assert.equal(highRisk.isValid, false);
  assert.equal(highRisk.validationError, 'risk_out_of_range');

  const offTick = calculateIdxPosition({
    accountCapital: 20_000_000,
    riskPercent: 2,
    entryPrice: 5003,
    targetPrice: 5500,
    stopLossPrice: 4700,
  });
  assert.equal(offTick.offTickWarning, true);

  const badStop = calculateIdxPosition({
    accountCapital: 20_000_000,
    riskPercent: 2,
    entryPrice: 5000,
    targetPrice: 5500,
    stopLossPrice: 5100,
  });
  assert.equal(badStop.isValid, false);
  assert.equal(badStop.validationError, 'stop_above_entry');

  const badTarget = calculateIdxPosition({
    accountCapital: 20_000_000,
    riskPercent: 2,
    entryPrice: 5000,
    targetPrice: 4900,
    stopLossPrice: 4700,
  });
  assert.equal(badTarget.isValid, false);
  assert.equal(badTarget.validationError, 'target_below_entry');
});

test('calculateAraArbBand applies standard symmetric tiers and FCA ±10% band', () => {
  const low = calculateAraArbBand(100);
  assert.ok(low);
  assert.equal(low.limitPercent, 35);
  assert.equal(low.araPrice, 135);
  assert.equal(low.arbPrice, 65);

  const mid = calculateAraArbBand(1000);
  assert.ok(mid);
  assert.equal(mid.limitPercent, 25);
  assert.equal(mid.araPrice, 1250);
  assert.equal(mid.arbPrice, 750);

  const high = calculateAraArbBand(10000);
  assert.ok(high);
  assert.equal(high.limitPercent, 20);
  assert.equal(high.araPrice, 12000);
  assert.equal(high.arbPrice, 8000);

  const fca = calculateAraArbBand(1000, true);
  assert.ok(fca);
  assert.equal(fca.isFca, true);
  assert.equal(fca.limitPercent, 10);
  assert.equal(fca.araPrice, 1100);
  assert.equal(fca.arbPrice, 900);
});

test('getIdxMarketClock detects session, break, closing auction, post-market, holiday, and weekend', () => {
  // Monday 10:00 WIB (03:00 UTC) -> Session 1
  const monSession1 = new Date('2026-12-21T03:00:00Z');
  assert.equal(getIdxMarketClock(monSession1).state, 'session_1');
  assert.equal(getIdxMarketClock(monSession1).isRegularHours, true);

  // Monday 12:30 WIB (05:30 UTC) -> Lunch break
  const monBreak = new Date('2026-12-21T05:30:00Z');
  assert.equal(getIdxMarketClock(monBreak).state, 'break');

  // Monday 15:55 WIB (08:55 UTC) -> Closing auction
  const closing = new Date('2026-12-21T08:55:00Z');
  assert.equal(getIdxMarketClock(closing).state, 'closing_auction');
  assert.equal(getIdxMarketClock(closing).isRegularHours, true);

  // Monday 16:05 WIB (09:05 UTC) -> Post-market
  const postMarket = new Date('2026-12-21T09:05:00Z');
  assert.equal(getIdxMarketClock(postMarket).state, 'post_market');

  // Non-holiday Friday 12:00 WIB (05:00 UTC) -> Friday break (11:30 - 14:00)
  const friBreak = new Date('2026-12-18T05:00:00Z');
  assert.equal(getIdxMarketClock(friBreak).state, 'break');

  // Christmas Friday (IDX holiday)
  const christmas = new Date('2026-12-25T03:00:00Z');
  assert.equal(getIdxMarketClock(christmas).state, 'holiday');
  assert.equal(getIdxMarketClock(christmas).isRegularHours, false);

  // Sunday -> Closed
  const sun = new Date('2026-12-20T04:00:00Z');
  assert.equal(getIdxMarketClock(sun).state, 'closed');
});

test('isSafeHttpUrl rejects dangerous schemes', () => {
  assert.equal(isSafeHttpUrl('https://www.idx.co.id/en'), true);
  assert.equal(isSafeHttpUrl('http://finance.yahoo.com'), true);
  assert.equal(isSafeHttpUrl('javascript:alert(1)'), false);
  assert.equal(isSafeHttpUrl('data:text/html,<script>alert(1)</script>'), false);
  assert.equal(isSafeHttpUrl('not-a-url'), false);
});

test('tallyBrainStances computes majority and split across 3 neutral brains', () => {
  assert.deepEqual(tallyBrainStances(['bullish', 'bullish', 'neutral']), {
    bullish: 2,
    neutral: 1,
    bearish: 0,
    majority: 'bullish',
  });
  assert.deepEqual(tallyBrainStances(['bullish', 'neutral', 'bearish']), {
    bullish: 1,
    neutral: 1,
    bearish: 1,
    majority: 'split',
  });
});

test('computeJournalAnalytics calculates win rate, avg R, profit factor, expectancy, and top mistake', () => {
  const analytics = computeJournalAnalytics([
    {
      id: '1',
      ticker: 'BBCA',
      tradeType: 'virtual',
      tag: 'followed_plan',
      outcome: 'win',
      rMultiple: 2,
      emotion: 'Calm',
      lesson: 'Waited for pullback',
      createdAt: '2026-12-01',
    },
    {
      id: '2',
      ticker: 'BBRI',
      tradeType: 'virtual',
      tag: 'fomo',
      outcome: 'loss',
      rMultiple: -1,
      emotion: 'Anxious',
      lesson: 'Chased green candle',
      createdAt: '2026-12-02',
    },
    {
      id: '3',
      ticker: 'TLKM',
      tradeType: 'virtual',
      tag: 'fomo',
      outcome: 'win',
      rMultiple: 1,
      emotion: 'Rushed',
      lesson: 'Got lucky on entry',
      createdAt: '2026-12-03',
    },
  ]);

  assert.equal(analytics.totalEntries, 3);
  assert.equal(analytics.closedTrades, 3);
  assert.equal(analytics.wins, 2);
  assert.equal(analytics.losses, 1);
  assert.ok(analytics.winRatePct !== null && Math.abs(analytics.winRatePct - 66.6667) < 0.01);
  assert.equal(analytics.profitFactor, 3);
  assert.equal(analytics.topMistakeTag, 'fomo');
  assert.ok(analytics.expectancyR !== null && Math.abs(analytics.expectancyR - 0.6667) < 0.01);
});
