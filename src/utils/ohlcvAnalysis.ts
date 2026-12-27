import type {
  CandlePatternType,
  ChartAnalystResponse,
  ChartAnalystZone,
  ChartTimeframe,
  DetectedCandlePattern,
  Language,
  OhlcvCandle,
  OhlcvEmaSummary,
  SwingPoint,
  TrendRegime,
  VolumeSpike,
} from '../types/idx.ts';

/**
 * Formats a ChartTimeframe value into a concise user-facing label.
 */
export function formatTimeframeLabel(tf: ChartTimeframe): string {
  switch (tf) {
    case '5':
      return '5m';
    case '15':
      return '15m';
    case '60':
      return '1H';
    case '240':
      return '4H';
    case 'D':
      return '1D';
    case 'W':
      return '1W';
    default:
      return '1D';
  }
}

/**
 * Computes Exponential Moving Average (EMA) aligned to the input close array.
 * Indices prior to `period - 1` return `null`.
 */
export function computeEma(closes: number[], period: number): Array<number | null> {
  if (!Number.isInteger(period) || period <= 0 || closes.length === 0) {
    return closes.map(() => null);
  }
  const result: Array<number | null> = new Array(closes.length).fill(null);
  if (closes.length < period) {
    return result;
  }

  let seedSum = 0;
  for (let i = 0; i < period; i += 1) {
    seedSum += closes[i];
  }
  let ema = seedSum / period;
  result[period - 1] = Number(ema.toFixed(2));

  const k = 2 / (period + 1);
  for (let i = period; i < closes.length; i += 1) {
    ema = closes[i] * k + ema * (1 - k);
    result[i] = Number(ema.toFixed(2));
  }
  return result;
}

/**
 * Returns the latest non-null value from an EMA series (or null).
 */
export function latestValue(series: Array<number | null>): number | null {
  for (let i = series.length - 1; i >= 0; i -= 1) {
    if (series[i] !== null && Number.isFinite(series[i] as number)) {
      return series[i];
    }
  }
  return null;
}

/**
 * Computes Average True Range (ATR) over `period` bars (default 14) for volatility-aware stop sizing.
 */
export function computeAtr14(candles: OhlcvCandle[], period = 14): number | null {
  if (candles.length < period + 1 || period <= 0) return null;
  const trueRanges: number[] = [];
  for (let i = 1; i < candles.length; i += 1) {
    const curr = candles[i];
    const prevClose = candles[i - 1].close;
    const tr = Math.max(
      curr.high - curr.low,
      Math.abs(curr.high - prevClose),
      Math.abs(curr.low - prevClose)
    );
    trueRanges.push(tr);
  }
  if (trueRanges.length < period) return null;
  let atr = trueRanges.slice(0, period).reduce((a, b) => a + b, 0) / period;
  for (let i = period; i < trueRanges.length; i += 1) {
    atr = (atr * (period - 1) + trueRanges[i]) / period;
  }
  return Number(atr.toFixed(2));
}

/**
 * Classifies simple trend regime from candle series + EMA20/EMA50 alignment.
 */
export function classifyTrendBias(candles: OhlcvCandle[]): TrendRegime {
  if (candles.length < 10) return 'sideways';
  const closes = candles.map((c) => c.close);
  const ema20 = latestValue(computeEma(closes, 20));
  const ema50 = latestValue(computeEma(closes, 50));
  const last = closes[closes.length - 1];
  const { swingHighs, swingLows } = detectSwingPoints(candles, 3, 4);
  const hh = swingHighs.length >= 2 && swingHighs[swingHighs.length - 1].price > swingHighs[swingHighs.length - 2].price;
  const hl = swingLows.length >= 2 && swingLows[swingLows.length - 1].price > swingLows[swingLows.length - 2].price;
  const lh = swingHighs.length >= 2 && swingHighs[swingHighs.length - 1].price < swingHighs[swingHighs.length - 2].price;
  const ll = swingLows.length >= 2 && swingLows[swingLows.length - 1].price < swingLows[swingLows.length - 2].price;

  if ((hh && hl) || (ema20 !== null && ema50 !== null && last > ema20 && ema20 > ema50 && !ll)) {
    return 'uptrend';
  }
  if ((lh && ll) || (ema20 !== null && ema50 !== null && last < ema20 && ema20 < ema50 && !hh)) {
    return 'downtrend';
  }
  return 'sideways';
}

/**
 * Groups sorted 1-hour candles into 4-hour OHLCV bars aligned to 4-hour WIB (UTC+7) buckets
 * so IDX session boundaries stay natural.
 */
export function resampleTo4H(hourlyCandles: OhlcvCandle[]): OhlcvCandle[] {
  if (hourlyCandles.length === 0) return [];
  const BUCKET_SECONDS = 4 * 3600;
  const WIB_OFFSET_SECONDS = 7 * 3600;

  const sorted = [...hourlyCandles].sort((a, b) => a.time - b.time);
  const buckets = new Map<number, OhlcvCandle>();

  for (const c of sorted) {
    if (
      !Number.isFinite(c.time) ||
      !Number.isFinite(c.open) ||
      !Number.isFinite(c.high) ||
      !Number.isFinite(c.low) ||
      !Number.isFinite(c.close)
    ) {
      continue;
    }
    const wibTime = c.time + WIB_OFFSET_SECONDS;
    const bucketKey = Math.floor(wibTime / BUCKET_SECONDS) * BUCKET_SECONDS - WIB_OFFSET_SECONDS;
    const existing = buckets.get(bucketKey);
    if (!existing) {
      buckets.set(bucketKey, {
        time: bucketKey,
        open: c.open,
        high: c.high,
        low: c.low,
        close: c.close,
        volume: Math.max(0, c.volume || 0),
      });
    } else {
      existing.high = Math.max(existing.high, c.high);
      existing.low = Math.min(existing.low, c.low);
      existing.close = c.close;
      existing.volume += Math.max(0, c.volume || 0);
    }
  }

  return Array.from(buckets.values()).sort((a, b) => a.time - b.time);
}

/**
 * Identifies local swing highs and lows using a symmetric lookback window.
 */
export function detectSwingPoints(
  candles: OhlcvCandle[],
  lookback = 3,
  maxEach = 6
): { swingHighs: SwingPoint[]; swingLows: SwingPoint[] } {
  const highPoints: SwingPoint[] = [];
  const lowPoints: SwingPoint[] = [];
  if (candles.length < lookback * 2 + 1) {
    return { swingHighs: highPoints, swingLows: lowPoints };
  }

  for (let i = lookback; i < candles.length - lookback; i += 1) {
    const curr = candles[i];
    let isHigh = true;
    let isLow = true;

    for (let j = i - lookback; j <= i + lookback; j += 1) {
      if (j === i) continue;
      if (candles[j].high >= curr.high) isHigh = false;
      if (candles[j].low <= curr.low) isLow = false;
      if (!isHigh && !isLow) break;
    }

    if (isHigh) {
      highPoints.push({ index: i, time: curr.time, price: curr.high, type: 'high' });
    }
    if (isLow) {
      lowPoints.push({ index: i, time: curr.time, price: curr.low, type: 'low' });
    }
  }

  return {
    swingHighs: highPoints.slice(-maxEach),
    swingLows: lowPoints.slice(-maxEach),
  };
}

/**
 * Flags candles whose volume significantly exceeds the trailing 20-bar average volume.
 */
export function detectVolumeSpikes(
  candles: OhlcvCandle[],
  multiplier = 1.5,
  avgWindow = 20,
  maxResults = 8
): VolumeSpike[] {
  const spikes: VolumeSpike[] = [];
  if (candles.length < 5) return spikes;

  for (let i = Math.min(avgWindow, 5); i < candles.length; i += 1) {
    const start = Math.max(0, i - avgWindow);
    let sum = 0;
    let count = 0;
    for (let j = start; j < i; j += 1) {
      if (candles[j].volume > 0) {
        sum += candles[j].volume;
        count += 1;
      }
    }
    if (count === 0) continue;
    const avg = sum / count;
    const curr = candles[i];
    if (avg > 0 && curr.volume >= avg * multiplier) {
      spikes.push({
        index: i,
        time: curr.time,
        volume: curr.volume,
        avgVolume: Math.round(avg),
        ratio: Number((curr.volume / avg).toFixed(2)),
        direction: curr.close >= curr.open ? 'up' : 'down',
      });
    }
  }

  return spikes.slice(-maxResults);
}

/**
 * Detects notable candlestick price-action patterns over the most recent candles.
 */
export function detectCandlePatterns(
  candles: OhlcvCandle[],
  recentCount = 12
): DetectedCandlePattern[] {
  const patterns: DetectedCandlePattern[] = [];
  if (candles.length < 3) return patterns;

  const startIdx = Math.max(1, candles.length - recentCount);

  // Rolling 20-bar high/low for breakout checks
  for (let i = startIdx; i < candles.length; i += 1) {
    const c = candles[i];
    const prev = candles[i - 1];
    const range = c.high - c.low;
    if (range <= 0) continue;

    const body = Math.abs(c.close - c.open);
    const upperWick = c.high - Math.max(c.open, c.close);
    const lowerWick = Math.min(c.open, c.close) - c.low;
    const isBull = c.close > c.open;
    const isBear = c.close < c.open;

    // Prior 10-bar volume average for simple volume confirmation flag
    const vStart = Math.max(0, i - 10);
    let vSum = 0;
    let vCount = 0;
    for (let j = vStart; j < i; j += 1) {
      if (candles[j].volume > 0) {
        vSum += candles[j].volume;
        vCount += 1;
      }
    }
    const avgVol = vCount > 0 ? vSum / vCount : 0;
    const volumeConfirmed = avgVol > 0 && c.volume >= avgVol * 1.25;

    // 1. Bullish Pin Bar / Hammer (long lower wick rejection — checked before doji so dragonfly hammers match)
    if (lowerWick >= Math.max(body, 0.0001) * 2 && lowerWick / range >= 0.55 && upperWick / range <= 0.25) {
      patterns.push({
        time: c.time,
        pattern: 'bullish_pin_bar',
        price: c.low,
        volumeConfirmed,
      });
      continue;
    }

    // 2. Bearish Pin Bar / Shooting Star (long upper wick rejection)
    if (upperWick >= Math.max(body, 0.0001) * 2 && upperWick / range >= 0.55 && lowerWick / range <= 0.25) {
      patterns.push({
        time: c.time,
        pattern: 'bearish_pin_bar',
        price: c.high,
        volumeConfirmed,
      });
      continue;
    }

    // 3. Doji indecision
    if (body / range <= 0.12) {
      patterns.push({
        time: c.time,
        pattern: 'doji',
        price: c.close,
        volumeConfirmed,
      });
      continue;
    }

    // 4. Engulfing patterns
    const prevBull = prev.close > prev.open;
    const prevBear = prev.close < prev.open;
    if (isBull && prevBear && c.close >= prev.open && c.open <= prev.close && body > Math.abs(prev.close - prev.open)) {
      patterns.push({
        time: c.time,
        pattern: 'bullish_engulfing',
        price: c.close,
        volumeConfirmed,
      });
      continue;
    }
    if (isBear && prevBull && c.open >= prev.close && c.close <= prev.open && body > Math.abs(prev.close - prev.open)) {
      patterns.push({
        time: c.time,
        pattern: 'bearish_engulfing',
        price: c.close,
        volumeConfirmed,
      });
      continue;
    }

    // 5. Inside bar compression
    if (c.high <= prev.high && c.low >= prev.low && range < (prev.high - prev.low) * 0.85) {
      patterns.push({
        time: c.time,
        pattern: 'inside_bar',
        price: c.close,
        volumeConfirmed: false,
      });
      continue;
    }

    // 6. Breakout above/below prior 20-bar range
    if (i >= 20) {
      let priorHigh = -Infinity;
      let priorLow = Infinity;
      for (let j = i - 20; j < i; j += 1) {
        if (candles[j].high > priorHigh) priorHigh = candles[j].high;
        if (candles[j].low < priorLow) priorLow = candles[j].low;
      }
      if (isBull && c.close > priorHigh && body / range >= 0.55) {
        patterns.push({
          time: c.time,
          pattern: 'breakout_up',
          price: c.close,
          volumeConfirmed,
        });
      } else if (isBear && c.close < priorLow && body / range >= 0.55) {
        patterns.push({
          time: c.time,
          pattern: 'breakout_down',
          price: c.close,
          volumeConfirmed,
        });
      }
    }
  }

  return patterns.slice(-8);
}

/**
 * Validates and sanitizes an untrusted array of OHLCV candle objects.
 */
export function sanitizeOhlcvCandles(raw: unknown, maxCount = 100): OhlcvCandle[] {
  if (!Array.isArray(raw)) return [];
  const cleaned: OhlcvCandle[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const c = item as Record<string, unknown>;
    const time = Number(c.time);
    const open = Number(c.open);
    const high = Number(c.high);
    const low = Number(c.low);
    const close = Number(c.close);
    const volume = Number(c.volume);

    if (
      !Number.isFinite(time) ||
      !Number.isFinite(open) ||
      !Number.isFinite(high) ||
      !Number.isFinite(low) ||
      !Number.isFinite(close) ||
      open <= 0 ||
      high <= 0 ||
      low <= 0 ||
      close <= 0 ||
      high < low
    ) {
      continue;
    }

    cleaned.push({
      time: Math.floor(time),
      open,
      high,
      low,
      close,
      volume: Number.isFinite(volume) && volume >= 0 ? Math.round(volume) : 0,
    });
  }
  return cleaned.sort((a, b) => a.time - b.time).slice(-maxCount);
}

/**
 * Validates a base64 PNG chart snapshot (no data URI prefix, max ~2MB decoded).
 */
export function isValidPngBase64(val: unknown, maxBytes = 2 * 1024 * 1024): string | null {
  if (typeof val !== 'string' || val.trim() === '') return null;
  let cleaned = val.trim();
  const allowedPrefix = /^data:image\/(png|jpeg|jpg|webp);base64,/i;
  if (allowedPrefix.test(cleaned)) {
    cleaned = cleaned.replace(allowedPrefix, '');
  } else if (cleaned.startsWith('data:')) {
    return null;
  }
  if (cleaned.length > Math.ceil((maxBytes * 4) / 3) + 16) {
    return null;
  }
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(cleaned)) {
    return null;
  }
  return cleaned;
}

function roundIdxTick(price: number): number {
  if (!Number.isFinite(price) || price <= 0) return 0;
  if (price < 200) return Math.round(price);
  if (price < 500) return Math.round(price / 2) * 2;
  if (price < 2000) return Math.round(price / 5) * 5;
  if (price < 5000) return Math.round(price / 10) * 10;
  return Math.round(price / 25) * 25;
}

function patternDisplayName(pattern: CandlePatternType, lang: Language): string {
  const en: Record<CandlePatternType, string> = {
    doji: 'Doji Indecision',
    bullish_pin_bar: 'Bullish Pin Bar / Hammer',
    bearish_pin_bar: 'Bearish Pin Bar / Shooting Star',
    bullish_engulfing: 'Bullish Engulfing',
    bearish_engulfing: 'Bearish Engulfing',
    inside_bar: 'Inside Bar Compression',
    breakout_up: 'Upside Breakout Candle',
    breakout_down: 'Downside Breakdown Candle',
  };
  const id: Record<CandlePatternType, string> = {
    doji: 'Doji (Keraguan Pasar)',
    bullish_pin_bar: 'Pin Bar Bullish / Hammer',
    bearish_pin_bar: 'Pin Bar Bearish / Shooting Star',
    bullish_engulfing: 'Bullish Engulfing',
    bearish_engulfing: 'Bearish Engulfing',
    inside_bar: 'Inside Bar (Konsolidasi)',
    breakout_up: 'Candle Breakout Naik',
    breakout_down: 'Candle Breakdown Turun',
  };
  return lang === 'id' ? id[pattern] : en[pattern];
}

function patternBeginnerTip(pattern: CandlePatternType | null, lang: Language): { title: string; body: string } {
  if (!pattern) {
    return lang === 'id'
      ? {
          title: 'Struktur Harga & Zona',
          body: 'Harga jarang memantul di satu angka tepat. Anggap area support dan resistance sebagai rentang zona tempat pembeli atau penjual biasanya bereaksi.',
        }
      : {
          title: 'Market Structure & Zones',
          body: 'Price rarely reverses at one exact tick. Treat support and resistance as shaded price ranges where buyers or sellers have reacted before.',
        };
  }
  const tips: Record<CandlePatternType, { enTitle: string; enBody: string; idTitle: string; idBody: string }> = {
    bullish_pin_bar: {
      enTitle: 'Bullish Pin Bar / Hammer',
      enBody: 'A long lower wick shows sellers pushed price down, but buyers stepped in before the close. It carries more weight near a support zone with rising volume.',
      idTitle: 'Pin Bar Bullish / Hammer',
      idBody: 'Ekor bawah yang panjang menunjukkan penjual sempat menekan harga, tetapi pembeli masuk lagi sebelum penutupan. Sinyal ini lebih kuat bila muncul dekat area support dengan volume tinggi.',
    },
    bearish_pin_bar: {
      enTitle: 'Bearish Pin Bar / Shooting Star',
      enBody: 'A long upper wick means buyers attempted higher prices but got rejected by sellers before the close. Watch if follow-through candles break below its low.',
      idTitle: 'Pin Bar Bearish / Shooting Star',
      idBody: 'Ekor atas panjang menandakan upaya kenaikan ditolak penjual menjelang penutupan. Perhatikan apakah candle berikutnya turun menembus titik terendahnya.',
    },
    bullish_engulfing: {
      enTitle: 'Bullish Engulfing',
      enBody: 'A green candle whose body completely covers the prior red candle suggests a sudden shift toward buying momentum. Confirm with higher-than-average volume.',
      idTitle: 'Bullish Engulfing',
      idBody: 'Candle hijau yang badannya menutup penuh candle merah sebelumnya menandakan dorongan beli baru. Konfirmasi dengan volume di atas rata-rata.',
    },
    bearish_engulfing: {
      enTitle: 'Bearish Engulfing',
      enBody: 'A red candle whose body covers the prior green candle warns that selling pressure overwhelmed buyers on that bar, especially near resistance.',
      idTitle: 'Bearish Engulfing',
      idBody: 'Candle merah yang menutup penuh badan candle hijau sebelumnya menandakan tekanan jual mendominasi, apalagi jika muncul dekat area resistance.',
    },
    inside_bar: {
      enTitle: 'Inside Bar',
      enBody: 'An inside bar stays entirely within the prior candle’s high and low, signaling pause or compression. Traders often wait for a clean break above or below the mother bar.',
      idTitle: 'Inside Bar',
      idBody: 'Inside bar berada seluruhnya di dalam rentang high-low candle sebelumnya, menandakan jeda atau kompresi volatilitas sebelum bergerak keluar rentang.',
    },
    doji: {
      enTitle: 'Doji Indecision',
      enBody: 'A tiny body means buyers and sellers fought to a draw during that session. Alone it is neutral — wait for the next candle to reveal direction.',
      idTitle: 'Doji (Keraguan Pasar)',
      idBody: 'Badan candle yang sangat kecil menunjukkan kekuatan pembeli dan penjual seimbang. Jangan langsung menebak arah — tunggu konfirmasi candle berikutnya.',
    },
    breakout_up: {
      enTitle: 'Range Breakout',
      enBody: 'Closing decisively above prior highs can signal fresh momentum, but fake breakouts happen when volume stays weak. Always look for volume confirmation.',
      idTitle: 'Breakout Rentang Atas',
      idBody: 'Penutupan kuat di atas high sebelumnya bisa membuka momentum baru, tetapi rawan false breakout jika volume lemah. Selalu cek konfirmasi volume.',
    },
    breakout_down: {
      enTitle: 'Support Breakdown',
      enBody: 'Closing decisively below recent lows signals sellers cleared prior demand. Avoid catching falling knives before price stabilizes and reclaims key levels.',
      idTitle: 'Breakdown Area Support',
      idBody: 'Penutupan tegas di bawah low sebelumnya menandakan tekanan jual menembus area demand. Hindari terburu-buru menangkap pisau jatuh sebelum harga stabil.',
    },
  };
  const item = tips[pattern];
  return lang === 'id'
    ? { title: item.idTitle, body: item.idBody }
    : { title: item.enTitle, body: item.enBody };
}

/**
 * Deterministic bilingual technical read built strictly from real OHLCV, EMA,
 * swing points, volume spikes, and detected candle patterns. Used when Gemini
 * is temporarily rate-limited so the Chart Analyst panel remains accurate & useful.
 */
export function buildQuantitativeChartAnalysis(params: {
  ticker: string;
  timeframe: ChartTimeframe;
  language: Language;
  candles: OhlcvCandle[];
  latestEmas: OhlcvEmaSummary;
  swingHighs: SwingPoint[];
  swingLows: SwingPoint[];
  volumeSpikes: VolumeSpike[];
  patterns: DetectedCandlePattern[];
}): ChartAnalystResponse {
  const { ticker, timeframe, language: lang, candles, latestEmas, swingHighs, swingLows, volumeSpikes, patterns } = params;
  const last = candles[candles.length - 1];
  const lastPrice = last.close;
  const highs = candles.map((c) => c.high);
  const lows = candles.map((c) => c.low);
  const windowHigh = Math.max(...highs);
  const windowLow = Math.min(...lows);
  const rangeSpan = Math.max(windowHigh - windowLow, lastPrice * 0.02);
  const bandHalf = Math.max(lastPrice * 0.008, rangeSpan * 0.035);

  // Determine market structure from latest two swing highs & lows
  const hh = swingHighs.length >= 2 && swingHighs[swingHighs.length - 1].price > swingHighs[swingHighs.length - 2].price;
  const hl = swingLows.length >= 2 && swingLows[swingLows.length - 1].price > swingLows[swingLows.length - 2].price;
  const lh = swingHighs.length >= 2 && swingHighs[swingHighs.length - 1].price < swingHighs[swingHighs.length - 2].price;
  const ll = swingLows.length >= 2 && swingLows[swingLows.length - 1].price < swingLows[swingLows.length - 2].price;

  let regime: TrendRegime = 'sideways';
  if ((hh && hl) || (latestEmas.ema20 && latestEmas.ema50 && lastPrice > latestEmas.ema20 && latestEmas.ema20 > latestEmas.ema50 && !ll)) {
    regime = 'uptrend';
  } else if ((lh && ll) || (latestEmas.ema20 && latestEmas.ema50 && lastPrice < latestEmas.ema20 && latestEmas.ema20 < latestEmas.ema50 && !hh)) {
    regime = 'downtrend';
  }

  const above20 = latestEmas.ema20 !== null ? lastPrice >= latestEmas.ema20 : null;
  const above50 = latestEmas.ema50 !== null ? lastPrice >= latestEmas.ema50 : null;
  const above200 = latestEmas.ema200 !== null ? lastPrice >= latestEmas.ema200 : null;
  const alignedCount = [above20, above50, above200].filter((v) => v !== null && v === (regime === 'uptrend')).length;

  const strength =
    regime === 'sideways'
      ? lang === 'id' ? 'Lemah / Konsolidasi' : 'Weak / Range-Bound'
      : alignedCount >= 3
        ? lang === 'id' ? 'Kuat' : 'Strong'
        : alignedCount >= 2
          ? lang === 'id' ? 'Moderat' : 'Moderate'
          : lang === 'id' ? 'Awal / Belum Terkonfirmasi' : 'Early / Mixed';

  const structureLabel =
    regime === 'uptrend'
      ? 'Uptrend (Higher Highs / Higher Lows)'
      : regime === 'downtrend'
        ? 'Downtrend (Lower Highs / Lower Lows)'
        : lang === 'id'
          ? 'Sideways / Range'
          : 'Sideways / Range';

  const fmt = (v: number) => `Rp ${Math.round(v).toLocaleString('id-ID')}`;
  const maParts: string[] = [];
  if (latestEmas.ema20 !== null) {
    maParts.push(`EMA20 ${fmt(latestEmas.ema20)} (${above20 ? (lang === 'id' ? 'di atas' : 'above') : (lang === 'id' ? 'di bawah' : 'below')})`);
  }
  if (latestEmas.ema50 !== null) {
    maParts.push(`EMA50 ${fmt(latestEmas.ema50)} (${above50 ? (lang === 'id' ? 'di atas' : 'above') : (lang === 'id' ? 'di bawah' : 'below')})`);
  }
  if (latestEmas.ema200 !== null) {
    maParts.push(`EMA200 ${fmt(latestEmas.ema200)} (${above200 ? (lang === 'id' ? 'di atas' : 'above') : (lang === 'id' ? 'di bawah' : 'below')})`);
  } else {
    maParts.push(lang === 'id' ? 'EMA200 belum cukup candle' : 'EMA200 insufficient bars');
  }

  // Build non-overlapping price-range zones cleanly framing current price
  const zones: ChartAnalystZone[] = [];
  const emaCandidates = [latestEmas.ema20, latestEmas.ema50, latestEmas.ema200].filter(
    (v): v is number => v !== null && Number.isFinite(v)
  );
  const midLow = windowLow + rangeSpan * 0.35;
  const midHigh = windowLow + rangeSpan * 0.65;
  const supportCandidates = [...swingLows.map((s) => s.price), ...emaCandidates, midHigh, midLow, windowLow]
    .filter((p) => p <= lastPrice * 0.992)
    .sort((a, b) => b - a);
  const resistCandidates = [...swingHighs.map((s) => s.price), ...emaCandidates, windowHigh]
    .filter((p) => p >= lastPrice * 1.005)
    .sort((a, b) => a - b);

  const uniqueLevels = (arr: number[], minGap: number) => {
    const out: number[] = [];
    for (const p of arr) {
      if (out.every((existing) => Math.abs(existing - p) >= minGap)) {
        out.push(p);
      }
      if (out.length >= 2) break;
    }
    return out;
  };

  const minGap = Math.max(bandHalf * 2.4, lastPrice * 0.025);
  const nearSupports = uniqueLevels(supportCandidates, minGap);
  const nearResists = uniqueLevels(resistCandidates, minGap);

  if (nearSupports[0] !== undefined) {
    const low = roundIdxTick(nearSupports[0] - bandHalf);
    const high = roundIdxTick(Math.min(nearSupports[0] + bandHalf * 0.5, lastPrice * 0.994));
    if (low < high) {
      zones.push({
        type: 'support',
        lowPrice: low,
        highPrice: high,
        label: lang === 'id' ? 'Swing Low Terbaru' : 'Swing Low Base',
        strength: lang === 'id' ? 'Area pantulan pembeli terdekat' : 'Nearest buyer defense area',
      });
    }
  }
  if (nearSupports[1] !== undefined) {
    const low = roundIdxTick(nearSupports[1] - bandHalf);
    const high = roundIdxTick(nearSupports[1] + bandHalf * 0.5);
    if (low < high) {
      zones.push({
        type: 'demand',
        lowPrice: low,
        highPrice: high,
        label: lang === 'id' ? 'Dasar Struktur' : 'Lower Demand',
        strength: lang === 'id' ? 'Support struktur lebih dalam' : 'Deeper structural base',
      });
    }
  }
  if (nearResists[0] !== undefined) {
    const low = roundIdxTick(Math.max(nearResists[0] - bandHalf * 0.5, lastPrice * 1.004));
    const high = roundIdxTick(nearResists[0] + bandHalf);
    if (low < high) {
      zones.push({
        type: 'resistance',
        lowPrice: low,
        highPrice: high,
        label: lang === 'id' ? 'Swing High Terbaru' : 'Swing High Cap',
        strength: lang === 'id' ? 'Area tekanan penjual terdekat' : 'Nearest seller rejection area',
      });
    }
  }
  if (nearResists[1] !== undefined) {
    const low = roundIdxTick(nearResists[1] - bandHalf * 0.5);
    const high = roundIdxTick(nearResists[1] + bandHalf);
    if (low < high) {
      zones.push({
        type: 'supply',
        lowPrice: low,
        highPrice: high,
        label: lang === 'id' ? 'Puncak Rentang' : 'Range Ceiling',
        strength: lang === 'id' ? 'Batas atas rentang grafik aktif' : 'Upper range supply ceiling',
      });
    }
  }

  const latestPatterns = patterns.slice(-3).reverse();
  const topPattern = latestPatterns[0] ?? null;
  const tip = patternBeginnerTip(topPattern?.pattern ?? null, lang);

  const avgVol = Math.round(candles.reduce((acc, c) => acc + c.volume, 0) / Math.max(1, candles.length));
  const lastVolRatio = avgVol > 0 ? last.volume / avgVol : 0;
  const latestSpike = volumeSpikes[volumeSpikes.length - 1];

  const volumeAssessment =
    lang === 'id'
      ? `Volume candle terakhir ${lastVolRatio.toFixed(2)}x dari rata-rata (${avgVol.toLocaleString('id-ID')}).${latestSpike ? ` Lonjakan volume terbaru tercatat ${latestSpike.ratio}x (${latestSpike.direction === 'up' ? 'candle naik' : 'candle turun'}).` : ' Belum ada lonjakan volume besar (>=1,5x) baru-baru ini.'}`
      : `Latest bar volume is ${lastVolRatio.toFixed(2)}x the window average (${avgVol.toLocaleString('id-ID')}).${latestSpike ? ` Most recent spike hit ${latestSpike.ratio}x (${latestSpike.direction === 'up' ? 'up bar' : 'down bar'}).` : ' No major (>=1.5x) volume spike on the latest bars.'}`;

  const patternsDetected = latestPatterns.map((p) => {
    const loc = `${fmt(p.price)} (${new Date(p.time * 1000).toISOString().slice(5, 10)})`;
    return {
      name: patternDisplayName(p.pattern, lang),
      location: loc,
      interpretation:
        lang === 'id'
          ? `Terbentuk di sekitar ${fmt(p.price)} — perhatikan apakah candle berikutnya melanjutkan atau menolak arah tersebut.`
          : `Formed near ${fmt(p.price)} — watch whether follow-through candles confirm or reject this reaction.`,
      volumeConfirmation: p.volumeConfirmed
        ? lang === 'id' ? 'Dikonfirmasi volume di atas rata-rata' : 'Confirmed by above-average volume'
        : lang === 'id' ? 'Volume relatif rendah / belum terkonfirmasi' : 'Muted volume — unconfirmed',
    };
  });

  const supRef = zones.find((z) => z.type === 'support');
  const resRef = zones.find((z) => z.type === 'resistance');

  return {
    ticker,
    timeframe,
    language: lang,
    usedSnapshot: false,
    sourceMode: 'quantitative_fallback',
    trendDirection: {
      regime,
      structureLabel,
      strength,
      maAlignment: maParts.join(' · '),
      explanation:
        lang === 'id'
          ? `Pada rentang ${candles.length} candle (${fmt(windowLow)} – ${fmt(windowHigh)}), ${ticker} ditutup di ${fmt(lastPrice)} dengan struktur ${structureLabel.toLowerCase()}.`
          : `Across the ${candles.length}-bar window (${fmt(windowLow)} – ${fmt(windowHigh)}), ${ticker} last traded at ${fmt(lastPrice)} in ${regime === 'uptrend' ? 'an' : 'a'} ${structureLabel.toLowerCase()} structure.`,
    },
    keyZones: {
      zones,
      note:
        lang === 'id'
          ? 'Zona dihitung dari cluster swing high/low dan ditulis sebagai rentang harga karena reaksi order di pasar jarang tepat di satu tick.'
          : 'Zones are derived from real swing high/low clusters and expressed as ranges because institutional orders rarely execute at one exact tick.',
    },
    candleReaction: {
      headline: topPattern
        ? lang === 'id'
          ? `Pola terbaru terdeteksi: ${patternDisplayName(topPattern.pattern, lang)} di sekitar ${fmt(topPattern.price)}.`
          : `Latest notable reaction: ${patternDisplayName(topPattern.pattern, lang)} near ${fmt(topPattern.price)}.`
        : lang === 'id'
          ? 'Belum ada pola pembalikan ekstrem; pergerakan candle cenderung mengikuti rentang normal.'
          : 'No extreme reversal candle detected; recent bars show normal range rotation.',
      patternsDetected,
      volumeAssessment,
    },
    summary: {
      bias:
        regime === 'uptrend'
          ? lang === 'id'
            ? `Bias edukasi saat ini cenderung konstruktif (${structureLabel}) selama harga bertahan di atas support terdekat.`
            : `Current educational bias leans constructive (${structureLabel}) while price holds above nearest support.`
          : regime === 'downtrend'
            ? lang === 'id'
              ? `Bias edukasi masih berhati-hati (${structureLabel}); tunggu perubahan struktur sebelum berasumsi tren berbalik.`
              : `Current educational bias stays cautious (${structureLabel}); wait for structure shift before assuming reversal.`
            : lang === 'id'
              ? `Harga bergerak dalam rentang (${structureLabel}); perhatikan reaksi di batas zona sebelum mengambil skenario.`
              : `Price is rotating within a range (${structureLabel}); monitor reactions at the zone boundaries before leaning directional.`,
      confirmCondition: resRef
        ? lang === 'id'
          ? `Penutupan kuat di atas ${fmt(resRef.highPrice)} disertai volume di atas rata-rata.`
          : `Decisive close above ${fmt(resRef.highPrice)} backed by above-average volume.`
        : lang === 'id'
          ? 'Terbentuk higher high baru dengan volume meningkat.'
          : 'New higher high confirmed with expanding volume.',
      invalidationCondition: supRef
        ? lang === 'id'
          ? `Penutupan tegas di bawah ${fmt(supRef.lowPrice)} membatalkan skenario bertahan di support.`
          : `Decisive close below ${fmt(supRef.lowPrice)} breaks the current support thesis.`
        : lang === 'id'
          ? 'Penurunan menembus swing low terbaru.'
          : 'Breakdown below the most recent swing low.',
      beginnerTipTitle: tip.title,
      beginnerTip: tip.body,
    },
    candleCountAnalyzed: candles.length,
    analyzedAt: new Date().toISOString(),
  };
}

