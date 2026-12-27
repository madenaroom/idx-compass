import type { ChartTimeframe, GroundingSource, OhlcvCandle } from '../src/types/idx.ts';
import { isSafeHttpUrl } from '../src/utils/idxMath.ts';
import { resampleTo4H } from '../src/utils/ohlcvAnalysis.ts';

export interface LiveStockSnapshot {
  symbol: string;
  tradingViewSymbol: string;
  yahooTicker: string;
  companyName: string;
  sector: string;
  close: number | null;
  changePct: number | null;
  changeAbs: number | null;
  high: number | null;
  low: number | null;
  volume: number | null;
  marketCap: number | null;
  peRatio: number | null;
  pbv: number | null;
  roe: number | null;
  der: number | null;
  dividendYield: number | null;
  revenueGrowth: number | null;
  epsGrowth: number | null;
  netIncome: number | null;
  rsi14: number | null;
  sma20: number | null;
  sma50: number | null;
  sma200: number | null;
  high52w: number | null;
  low52w: number | null;
  fetchedAt: string;
  sourceName: string;
}

export interface LiveNewsItem {
  title: string;
  url: string;
  publisher: string;
  publishedAt: string;
}

export interface LiveTechnicalLevels {
  supportLevels: number[];
  resistanceLevels: number[];
  recentCloses: number[];
  periodHigh: number | null;
  periodLow: number | null;
}

const TV_COLUMNS = [
  'name',
  'description',
  'sector',
  'close',
  'change',
  'change_abs',
  'volume',
  'market_cap_basic',
  'price_earnings_ttm',
  'price_book_fq',
  'return_on_equity',
  'debt_to_equity',
  'dividends_yield_current',
  'total_revenue_yoy_growth_ttm',
  'earnings_per_share_diluted_yoy_growth_ttm',
  'net_income_ttm',
  'RSI',
  'SMA20',
  'SMA50',
  'SMA200',
  'high',
  'low',
  'price_52_week_high',
  'price_52_week_low',
] as const;

const CACHE_TTL_MS = 60_000;
const snapshotCache = new Map<string, { expires: number; value: LiveStockSnapshot }>();
const newsCache = new Map<string, { expires: number; value: LiveNewsItem[] }>();
const techCache = new Map<string, { expires: number; value: LiveTechnicalLevels }>();
const ohlcvCache = new Map<string, { expires: number; value: { candles: OhlcvCandle[]; prevClose: number | null; fetchedAt: string } }>();

function numOrNull(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

/**
 * Fetches live IDX market quotes, fundamentals, and technical indicators in batch
 * from TradingView's public Indonesia scanner endpoint.
 */
export async function fetchIdxSnapshotsBatch(symbols: string[]): Promise<LiveStockSnapshot[]> {
  const unique = Array.from(new Set(symbols.map((s) => s.trim().toUpperCase()).filter(Boolean)));
  if (unique.length === 0) return [];

  const now = Date.now();
  const cachedResults: LiveStockSnapshot[] = [];
  const toFetch: string[] = [];

  for (const sym of unique) {
    const hit = snapshotCache.get(sym);
    if (hit && hit.expires > now) {
      cachedResults.push(hit.value);
    } else {
      toFetch.push(sym);
    }
  }

  let fetchedResults: LiveStockSnapshot[] = [];
  if (toFetch.length > 0) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10_000);
    try {
      const res = await fetch('https://scanner.tradingview.com/indonesia/scan', {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'Mozilla/5.0',
        },
        body: JSON.stringify({
          symbols: {
            tickers: toFetch.map((s) => `IDX:${s}`),
            query: { types: [] },
          },
          columns: [...TV_COLUMNS],
        }),
      });

      if (!res.ok) {
        throw new Error(`TradingView scanner HTTP ${res.status}`);
      }

      const json = (await res.json()) as {
        data?: Array<{ s: string; d: unknown[] }>;
      };
      const fetchedAt = new Date().toISOString();

      fetchedResults = (json.data || []).map((row) => {
        const d = row.d || [];
        const sym = String(d[0] || row.s.replace(/^IDX:/, '')).toUpperCase();
        const snap: LiveStockSnapshot = {
          symbol: sym,
          tradingViewSymbol: `IDX:${sym}`,
          yahooTicker: `${sym}.JK`,
          companyName: String(d[1] || sym),
          sector: String(d[2] || 'General Equities'),
          close: numOrNull(d[3]),
          changePct: numOrNull(d[4]),
          changeAbs: numOrNull(d[5]),
          volume: numOrNull(d[6]),
          marketCap: numOrNull(d[7]),
          peRatio: numOrNull(d[8]),
          pbv: numOrNull(d[9]),
          roe: numOrNull(d[10]),
          der: numOrNull(d[11]),
          dividendYield: numOrNull(d[12]),
          revenueGrowth: numOrNull(d[13]),
          epsGrowth: numOrNull(d[14]),
          netIncome: numOrNull(d[15]),
          rsi14: numOrNull(d[16]),
          sma20: numOrNull(d[17]),
          sma50: numOrNull(d[18]),
          sma200: numOrNull(d[19]),
          high: numOrNull(d[20]),
          low: numOrNull(d[21]),
          high52w: numOrNull(d[22]),
          low52w: numOrNull(d[23]),
          fetchedAt,
          sourceName: 'TradingView IDX Scanner',
        };
        snapshotCache.set(sym, { expires: now + CACHE_TTL_MS, value: snap });
        return snap;
      });
    } finally {
      clearTimeout(timeout);
    }
  }

  const bySym = new Map<string, LiveStockSnapshot>();
  for (const s of [...cachedResults, ...fetchedResults]) {
    bySym.set(s.symbol, s);
  }
  return unique.map((sym) => bySym.get(sym)).filter(Boolean) as LiveStockSnapshot[];
}

export async function fetchIdxSnapshot(symbol: string): Promise<LiveStockSnapshot | null> {
  const list = await fetchIdxSnapshotsBatch([symbol]);
  return list[0] || null;
}

function decodeXmlEntities(text: string): string {
  return text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : '';
    })
    .replace(/&#([0-9]+);/g, (_m, dec) => {
      const code = parseInt(dec, 10);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : '';
    })
    .trim();
}

function extractTag(xmlBlock: string, tag: string): string {
  const match = xmlBlock.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i'));
  return match ? decodeXmlEntities(match[1]) : '';
}

/**
 * Fetches live IDX news headlines & clickable URLs from Google News RSS.
 */
export async function fetchIdxNews(symbol: string, lang: 'en' | 'id'): Promise<LiveNewsItem[]> {
  const cacheKey = `${symbol.toUpperCase()}_${lang}`;
  const now = Date.now();
  const hit = newsCache.get(cacheKey);
  if (hit && hit.expires > now) {
    return hit.value;
  }

  const q =
    lang === 'id'
      ? `"${symbol}" (saham OR laba OR dividen OR IHSG) when:30d`
      : `"${symbol}" (Indonesia OR IDX OR earnings OR dividend OR bank) when:30d`;
  const hl = lang === 'id' ? 'id' : 'en-ID';
  const ceid = lang === 'id' ? 'ID:id' : 'ID:en';
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=${hl}&gl=ID&ceid=${ceid}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8_000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'Mozilla/5.0' },
    });
    if (!res.ok) return [];
    const xml = await res.text();
    const items = xml.match(/<item>[\s\S]*?<\/item>/gi) || [];

    const parsed: LiveNewsItem[] = [];
    for (const block of items.slice(0, 12)) {
      const rawTitle = extractTag(block, 'title');
      const link = extractTag(block, 'link');
      const pubDate = extractTag(block, 'pubDate');
      const source = extractTag(block, 'source') || 'Google News';

      if (!rawTitle || !link || !isSafeHttpUrl(link)) continue;
      // Strip trailing " - Publisher" suffix if duplicated
      const cleanTitle = rawTitle.replace(/\s+-\s+[^-]+$/, '').trim() || rawTitle;
      const lowerTitle = cleanTitle.toLowerCase();
      if (lowerTitle.includes('stock price, news, quote and history') || lowerTitle.includes('charts, data and news')) {
        continue;
      }
      let dateStr = '';
      if (pubDate) {
        const d = new Date(pubDate);
        if (!Number.isNaN(d.getTime())) {
          dateStr = d.toISOString().slice(0, 10);
        }
      }
      parsed.push({
        title: cleanTitle,
        url: link,
        publisher: source,
        publishedAt: dateStr || new Date().toISOString().slice(0, 10),
      });
      if (parsed.length >= 6) break;
    }

    newsCache.set(cacheKey, { expires: now + 180_000, value: parsed });
    return parsed;
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Fetches 3 months of daily OHLC history from Yahoo Finance to compute real
 * swing support/resistance levels and sparkline closes.
 */
export async function fetchIdxTechnicalLevels(symbol: string): Promise<LiveTechnicalLevels | null> {
  const sym = symbol.toUpperCase();
  const now = Date.now();
  const hit = techCache.get(sym);
  if (hit && hit.expires > now) {
    return hit.value;
  }

  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}.JK?range=3mo&interval=1d`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8_000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'Mozilla/5.0' },
    });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      chart?: {
        result?: Array<{
          indicators?: {
            quote?: Array<{
              high?: Array<number | null>;
              low?: Array<number | null>;
              close?: Array<number | null>;
            }>;
          };
        }>;
      };
    };

    const quote = json.chart?.result?.[0]?.indicators?.quote?.[0];
    if (!quote) return null;

    const highs = (quote.high || []).filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
    const lows = (quote.low || []).filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
    const closes = (quote.close || []).filter((v): v is number => typeof v === 'number' && Number.isFinite(v));

    if (closes.length === 0) return null;
    const lastClose = closes[closes.length - 1];
    const periodHigh = highs.length ? Math.max(...highs) : null;
    const periodLow = lows.length ? Math.min(...lows) : null;

    const sortedLows = [...lows].sort((a, b) => a - b);
    const sortedHighs = [...highs].sort((a, b) => a - b);

    const recent20Low = lows.length ? Math.min(...lows.slice(-20)) : null;
    const recent20High = highs.length ? Math.max(...highs.slice(-20)) : null;
    const p25Low = sortedLows.length ? sortedLows[Math.floor(sortedLows.length * 0.25)] : null;
    const p75High = sortedHighs.length ? sortedHighs[Math.floor(sortedHighs.length * 0.75)] : null;

    const supportCandidates = [recent20Low, p25Low, periodLow]
      .filter((v): v is number => v !== null && v <= lastClose * 1.01)
      .map((v) => Math.round(v));
    const resistanceCandidates = [recent20High, p75High, periodHigh]
      .filter((v): v is number => v !== null && v >= lastClose * 0.99)
      .map((v) => Math.round(v));

    const result: LiveTechnicalLevels = {
      supportLevels: Array.from(new Set(supportCandidates)).sort((a, b) => b - a).slice(0, 3),
      resistanceLevels: Array.from(new Set(resistanceCandidates)).sort((a, b) => a - b).slice(0, 3),
      recentCloses: closes.slice(-20).map((c) => Math.round(c)),
      periodHigh: periodHigh ? Math.round(periodHigh) : null,
      periodLow: periodLow ? Math.round(periodLow) : null,
    };

    techCache.set(sym, { expires: now + 180_000, value: result });
    return result;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Fetches OHLCV candlestick history for an IDX ticker across 5m, 15m, 1H, 4H (resampled), 1D, and 1W.
 */
export async function fetchIdxOhlcv(
  symbol: string,
  timeframe: ChartTimeframe
): Promise<{ candles: OhlcvCandle[]; prevClose: number | null; fetchedAt: string }> {
  const sym = symbol.toUpperCase();
  const cacheKey = `${sym}_${timeframe}`;
  const now = Date.now();
  const hit = ohlcvCache.get(cacheKey);
  if (hit && hit.expires > now) {
    return hit.value;
  }

  let range = '1y';
  let interval = '1d';
  if (timeframe === '5') {
    range = '5d';
    interval = '5m';
  } else if (timeframe === '15') {
    range = '1mo';
    interval = '15m';
  } else if (timeframe === '60') {
    range = '1mo';
    interval = '60m';
  } else if (timeframe === '240') {
    range = '3mo';
    interval = '60m';
  } else if (timeframe === 'D') {
    range = '1y';
    interval = '1d';
  } else if (timeframe === 'W') {
    range = '2y';
    interval = '1wk';
  }

  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}.JK?range=${range}&interval=${interval}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'Mozilla/5.0' },
    });
    if (!res.ok) {
      throw new Error(`Yahoo Finance OHLCV HTTP ${res.status}`);
    }
    const json = (await res.json()) as {
      chart?: {
        result?: Array<{
          meta?: {
            chartPreviousClose?: number;
            previousClose?: number;
          };
          timestamp?: number[];
          indicators?: {
            quote?: Array<{
              open?: Array<number | null>;
              high?: Array<number | null>;
              low?: Array<number | null>;
              close?: Array<number | null>;
              volume?: Array<number | null>;
            }>;
          };
        }>;
      };
    };

    const result = json.chart?.result?.[0];
    if (!result || !Array.isArray(result.timestamp) || !result.indicators?.quote?.[0]) {
      throw new Error(`No OHLCV data returned for ${sym}.JK`);
    }

    const timestamps = result.timestamp;
    const q = result.indicators.quote[0];
    const opens = q.open || [];
    const highs = q.high || [];
    const lows = q.low || [];
    const closes = q.close || [];
    const volumes = q.volume || [];

    const dedup = new Map<number, OhlcvCandle>();
    for (let i = 0; i < timestamps.length; i += 1) {
      const t = timestamps[i];
      const o = opens[i];
      const h = highs[i];
      const l = lows[i];
      const c = closes[i];
      const v = volumes[i];
      if (
        typeof t !== 'number' ||
        typeof o !== 'number' ||
        typeof h !== 'number' ||
        typeof l !== 'number' ||
        typeof c !== 'number' ||
        !Number.isFinite(o) ||
        !Number.isFinite(h) ||
        !Number.isFinite(l) ||
        !Number.isFinite(c) ||
        o <= 0 ||
        h <= 0 ||
        l <= 0 ||
        c <= 0
      ) {
        continue;
      }
      dedup.set(t, {
        time: Math.floor(t),
        open: Number(o.toFixed(2)),
        high: Number(h.toFixed(2)),
        low: Number(l.toFixed(2)),
        close: Number(c.toFixed(2)),
        volume: typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.round(v) : 0,
      });
    }

    let candles = Array.from(dedup.values()).sort((a, b) => a.time - b.time);
    if (timeframe === '240') {
      candles = resampleTo4H(candles);
    }

    const prevClose = numOrNull(result.meta?.previousClose ?? result.meta?.chartPreviousClose);
    const payload = {
      candles,
      prevClose,
      fetchedAt: new Date().toISOString(),
    };
    ohlcvCache.set(cacheKey, { expires: now + CACHE_TTL_MS, value: payload });
    return payload;
  } finally {
    clearTimeout(timeout);
  }
}

export function formatMarketCapIdr(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '';
  if (value >= 1e12) return `Rp ${(value / 1e12).toFixed(2)} T`;
  if (value >= 1e9) return `Rp ${(value / 1e9).toFixed(2)} M`;
  return `Rp ${Math.round(value).toLocaleString('id-ID')}`;
}

export function formatNetIncomeIdr(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '';
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 1e12) return `${sign}Rp ${(abs / 1e12).toFixed(2)} T`;
  if (abs >= 1e9) return `${sign}Rp ${(abs / 1e9).toFixed(2)} B`;
  return `${sign}Rp ${Math.round(abs).toLocaleString('id-ID')}`;
}

export function buildGroundingSources(
  symbol: string,
  news: LiveNewsItem[]
): GroundingSource[] {
  const sources: GroundingSource[] = [
    {
      url: `https://www.tradingview.com/symbols/IDX-${symbol}/`,
      title: `TradingView IDX:${symbol}`,
    },
    {
      url: `https://finance.yahoo.com/quote/${symbol}.JK/`,
      title: `Yahoo Finance ${symbol}.JK`,
    },
  ];
  for (const n of news.slice(0, 6)) {
    if (isSafeHttpUrl(n.url)) {
      sources.push({ url: n.url, title: `${n.publisher}: ${n.title.slice(0, 50)}` });
    }
  }
  return sources;
}

export function buildLiveContextBlock(
  snapshot: LiveStockSnapshot | null,
  news: LiveNewsItem[],
  tech: LiveTechnicalLevels | null
): string {
  const lines: string[] = [];
  if (snapshot) {
    lines.push(`LIVE IDX MARKET DATA (Source: ${snapshot.sourceName}, fetched ${snapshot.fetchedAt.slice(0, 10)}):`);
    lines.push(`- Symbol: ${snapshot.symbol} (${snapshot.yahooTicker}) | Company: ${snapshot.companyName} | Sector: ${snapshot.sector}`);
    if (snapshot.close !== null) {
      lines.push(`- Last Close: Rp ${snapshot.close.toLocaleString('id-ID')} (Change: ${snapshot.changePct !== null ? `${snapshot.changePct >= 0 ? '+' : ''}${snapshot.changePct.toFixed(2)}%` : 'N/A'}, Abs: ${snapshot.changeAbs !== null ? snapshot.changeAbs : 'N/A'})`);
    }
    if (snapshot.volume !== null) lines.push(`- Volume: ${Math.round(snapshot.volume).toLocaleString('id-ID')} shares`);
    if (snapshot.marketCap !== null) lines.push(`- Market Cap: ${formatMarketCapIdr(snapshot.marketCap)}`);
    if (snapshot.peRatio !== null) lines.push(`- P/E Ratio (TTM): ${snapshot.peRatio.toFixed(2)}x`);
    if (snapshot.pbv !== null) lines.push(`- P/BV (FQ): ${snapshot.pbv.toFixed(2)}x`);
    if (snapshot.roe !== null) lines.push(`- ROE: ${snapshot.roe.toFixed(2)}%`);
    if (snapshot.der !== null) lines.push(`- Debt-to-Equity (DER): ${snapshot.der.toFixed(2)}x (${(snapshot.der * 100).toFixed(1)}%)`);
    if (snapshot.dividendYield !== null) lines.push(`- Dividend Yield (Current): ${snapshot.dividendYield.toFixed(2)}%`);
    if (snapshot.revenueGrowth !== null) lines.push(`- Revenue YoY Growth (TTM): ${snapshot.revenueGrowth.toFixed(2)}%`);
    if (snapshot.epsGrowth !== null) lines.push(`- EPS YoY Growth (TTM): ${snapshot.epsGrowth.toFixed(2)}%`);
    if (snapshot.netIncome !== null) lines.push(`- Net Income (TTM): ${formatNetIncomeIdr(snapshot.netIncome)}`);
    if (snapshot.rsi14 !== null) lines.push(`- RSI (14): ${snapshot.rsi14.toFixed(2)}`);
    if (snapshot.sma20 !== null || snapshot.sma50 !== null || snapshot.sma200 !== null) {
      lines.push(
        `- Moving Averages: SMA20=${snapshot.sma20 !== null ? Math.round(snapshot.sma20) : 'N/A'}, SMA50=${snapshot.sma50 !== null ? Math.round(snapshot.sma50) : 'N/A'}, SMA200=${snapshot.sma200 !== null ? Math.round(snapshot.sma200) : 'N/A'}`
      );
    }
    if (snapshot.high52w !== null || snapshot.low52w !== null) {
      lines.push(`- 52-Week Range: Low Rp ${snapshot.low52w ?? 'N/A'} – High Rp ${snapshot.high52w ?? 'N/A'}`);
    }
  } else {
    lines.push('LIVE IDX MARKET DATA: Unavailable from TradingView scanner for this symbol.');
  }

  if (tech) {
    lines.push(`YAHOO FINANCE 3M TECHNICAL LEVELS:`);
    lines.push(`- Support zones (IDR): ${tech.supportLevels.map((v) => `Rp ${v.toLocaleString('id-ID')}`).join(', ') || 'N/A'}`);
    lines.push(`- Resistance zones (IDR): ${tech.resistanceLevels.map((v) => `Rp ${v.toLocaleString('id-ID')}`).join(', ') || 'N/A'}`);
  }

  if (news.length > 0) {
    lines.push(`RECENT GOOGLE NEWS HEADLINES (${news.length} items):`);
    news.slice(0, 6).forEach((n, idx) => {
      lines.push(`${idx + 1}. [${n.publishedAt}] ${n.title} (${n.publisher})`);
    });
  } else {
    lines.push('RECENT GOOGLE NEWS HEADLINES: None returned.');
  }

  return lines.join('\n');
}
