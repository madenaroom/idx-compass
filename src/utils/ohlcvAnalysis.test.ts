import assert from 'node:assert/strict';
import test from 'node:test';
import type { OhlcvCandle } from '../types/idx.ts';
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
  resampleTo4H,
  sanitizeOhlcvCandles,
} from './ohlcvAnalysis.ts';

function makeSeries(closes: number[], baseVol = 1000): OhlcvCandle[] {
  return closes.map((close, idx) => ({
    time: 1700000000 + idx * 3600,
    open: close - 10,
    high: close + 20,
    low: close - 20,
    close,
    volume: baseVol,
  }));
}

test('computeEma returns nulls before period-1 and tracks exact SMA seed', () => {
  const closes = [100, 102, 104, 106, 108, 110];
  const ema3 = computeEma(closes, 3);
  assert.equal(ema3[0], null);
  assert.equal(ema3[1], null);
  assert.equal(ema3[2], 102);
  assert.equal(ema3[3], 104);
  assert.equal(ema3[4], 106);
  assert.equal(ema3[5], 108);
});

test('computeAtr14 calculates average true range and returns null on short series', () => {
  assert.equal(computeAtr14(makeSeries([100, 102, 104])), null);
  const steady = makeSeries(Array(20).fill(5000));
  // Each bar high-low is 40 with identical close=5000
  const atr = computeAtr14(steady, 14);
  assert.equal(atr, 40);
});

test('classifyTrendBias distinguishes uptrend and downtrend cleanly', () => {
  const up = makeSeries(Array.from({ length: 60 }, (_, i) => 4000 + i * 25));
  const down = makeSeries(Array.from({ length: 60 }, (_, i) => 6000 - i * 25));
  assert.equal(classifyTrendBias(up), 'uptrend');
  assert.equal(classifyTrendBias(down), 'downtrend');
});

test('resampleTo4H merges consecutive 1H bars into 4-hour OHLCV buckets', () => {
  const start = Date.UTC(2025, 0, 2, 2, 0, 0) / 1000;
  const hourly: OhlcvCandle[] = [
    { time: start, open: 9000, high: 9100, low: 8950, close: 9050, volume: 100 },
    { time: start + 3600, open: 9050, high: 9200, low: 9000, close: 9150, volume: 200 },
    { time: start + 7200, open: 9150, high: 9180, low: 9020, close: 9080, volume: 150 },
    { time: start + 10800, open: 9080, high: 9300, low: 9070, close: 9250, volume: 500 },
  ];
  const res = resampleTo4H(hourly);
  assert.equal(res.length, 2);
  assert.equal(res[0].open, 9000);
  assert.equal(res[0].high, 9200);
  assert.equal(res[0].low, 8950);
  assert.equal(res[0].close, 9080);
  assert.equal(res[0].volume, 450);
  assert.equal(res[1].close, 9250);
});

test('detectSwingPoints locates local highs and lows cleanly', () => {
  const prices = [100, 105, 110, 120, 110, 105, 95, 105, 115, 125, 115, 105];
  const candles = makeSeries(prices);
  const { swingHighs, swingLows } = detectSwingPoints(candles, 2, 5);
  assert.ok(swingHighs.some((s) => s.price === 140));
  assert.ok(swingLows.some((s) => s.price === 75));
});

test('detectVolumeSpikes catches 2x average volume bursts', () => {
  const candles = makeSeries(Array(25).fill(5000), 1000);
  candles[24].volume = 2500;
  candles[24].close = 5100;
  candles[24].open = 5000;
  const spikes = detectVolumeSpikes(candles, 1.5);
  assert.equal(spikes.length, 1);
  assert.equal(spikes[0].direction, 'up');
  assert.equal(spikes[0].ratio, 2.5);
});

test('detectCandlePatterns identifies bullish pin bar and engulfing candles', () => {
  const candles = makeSeries(Array(10).fill(1000), 100);
  candles[8] = { time: 1700000000 + 8 * 3600, open: 1020, high: 1025, low: 990, close: 995, volume: 100 };
  candles[9] = { time: 1700000000 + 9 * 3600, open: 990, high: 1040, low: 988, close: 1035, volume: 220 };
  const pats = detectCandlePatterns(candles, 5);
  assert.ok(pats.some((p) => p.pattern === 'bullish_engulfing' && p.volumeConfirmed));

  const pinCandles = makeSeries(Array(10).fill(1000), 100);
  pinCandles[9] = { time: 1700000000 + 9 * 3600, open: 1000, high: 1005, low: 900, close: 1002, volume: 180 };
  const pinPats = detectCandlePatterns(pinCandles, 3);
  assert.ok(pinPats.some((p) => p.pattern === 'bullish_pin_bar'));
});

test('sanitizeOhlcvCandles drops malformed entries and preserves order', () => {
  const raw = [
    { time: 200, open: 10, high: 12, low: 9, close: 11, volume: 50 },
    { time: 100, open: -5, high: 12, low: 9, close: 11, volume: 50 },
    { time: 150, open: 10, high: 8, low: 12, close: 11, volume: 50 },
    { time: 120, open: 9, high: 11, low: 8, close: 10, volume: 40 },
  ];
  const cleaned = sanitizeOhlcvCandles(raw, 10);
  assert.equal(cleaned.length, 2);
  assert.equal(cleaned[0].time, 120);
  assert.equal(cleaned[1].time, 200);
});

test('isValidPngBase64 accepts PNG, JPEG, and WebP data URLs and rejects invalid payloads', () => {
  assert.equal(isValidPngBase64('data:image/png;base64,iVBORw0KGgo='), 'iVBORw0KGgo=');
  assert.equal(isValidPngBase64('data:image/jpeg;base64,/9j/4AAQ='), '/9j/4AAQ=');
  assert.equal(isValidPngBase64('data:image/webp;base64,UklGRg=='), 'UklGRg==');
  assert.equal(isValidPngBase64('data:image/svg+xml;base64,PHN2Zz4='), null);
  assert.equal(isValidPngBase64('javascript:alert(1)'), null);
  assert.equal(isValidPngBase64(''), null);
  assert.equal(formatTimeframeLabel('240'), '4H');
});

test('buildQuantitativeChartAnalysis marks quantitative_fallback sourceMode and valid zone ranges', () => {
  const closes = Array.from({ length: 40 }, (_, i) => 5000 + i * 25 + (i % 4 === 0 ? -40 : 10));
  const candles = makeSeries(closes, 10000);
  const { swingHighs, swingLows } = detectSwingPoints(candles, 2, 5);
  const volumeSpikes = detectVolumeSpikes(candles, 1.5);
  const patterns = detectCandlePatterns(candles, 10);

  const en = buildQuantitativeChartAnalysis({
    ticker: 'BBCA',
    timeframe: 'D',
    language: 'en',
    candles,
    latestEmas: { ema20: 5700, ema50: 5500, ema200: 5200 },
    swingHighs,
    swingLows,
    volumeSpikes,
    patterns,
  });
  assert.equal(en.sourceMode, 'quantitative_fallback');
  assert.equal(en.trendDirection.regime, 'uptrend');
  assert.ok(en.keyZones.zones.length >= 2);
  for (const z of en.keyZones.zones) {
    assert.ok(z.lowPrice < z.highPrice);
  }

  const id = buildQuantitativeChartAnalysis({
    ticker: 'BBCA',
    timeframe: '240',
    language: 'id',
    candles,
    latestEmas: { ema20: 5700, ema50: 5500, ema200: null },
    swingHighs,
    swingLows,
    volumeSpikes,
    patterns,
  });
  assert.equal(id.sourceMode, 'quantitative_fallback');
  assert.ok(id.trendDirection.maAlignment.includes('EMA200 belum cukup candle'));
  assert.ok(id.summary.bias.toLowerCase().includes('edukasi'));
});
