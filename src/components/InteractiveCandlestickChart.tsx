import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import {
  CandlestickSeries,
  ColorType,
  createChart,
  CrosshairMode,
  HistogramSeries,
  LineSeries,
  type IChartApi,
  type ISeriesApi,
  type MouseEventParams,
  type Time,
  type UTCTimestamp,
} from 'lightweight-charts';
import { Eye, EyeOff, Loader2, RefreshCw } from 'lucide-react';
import type {
  ChartAnalystZone,
  ChartTimeframe,
  Language,
  OhlcvCandle,
  OhlcvResponse,
  ZoneType,
} from '../types/idx';
import type { TranslationDict } from '../i18n/translations';

export interface InteractiveChartHandle {
  captureSnapshot: () => string | null;
}

interface InteractiveCandlestickChartProps {
  ohlcv: OhlcvResponse | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  timeframe: ChartTimeframe;
  language: Language;
  t: TranslationDict;
  showZones: boolean;
  plottedZones: ChartAnalystZone[];
  onClearZones: () => void;
  emaEnabled: { ema20: boolean; ema50: boolean; ema200: boolean };
  onToggleEma: (key: 'ema20' | 'ema50' | 'ema200') => void;
  fullView?: boolean;
}

interface ZoneBandRect {
  key: string;
  type: ZoneType;
  label: string;
  lowPrice: number;
  highPrice: number;
  top: number;
  height: number;
}

const ZONE_STYLES: Record<ZoneType, { bg: string; border: string; text: string }> = {
  support: {
    bg: 'rgba(16, 185, 129, 0.14)',
    border: 'rgba(52, 211, 153, 0.65)',
    text: '#6EE7B7',
  },
  demand: {
    bg: 'rgba(14, 165, 233, 0.14)',
    border: 'rgba(56, 189, 248, 0.65)',
    text: '#7DD3FC',
  },
  resistance: {
    bg: 'rgba(244, 63, 94, 0.14)',
    border: 'rgba(251, 113, 133, 0.65)',
    text: '#FDA4AF',
  },
  supply: {
    bg: 'rgba(245, 158, 11, 0.14)',
    border: 'rgba(251, 191, 36, 0.65)',
    text: '#FCD34D',
  },
};

function fmtPrice(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v)) return '—';
  return Math.round(v).toLocaleString('id-ID');
}

function fmtCompactVol(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v)) return '—';
  if (v >= 1e9) return `${(v / 1e9).toFixed(2)}B`;
  if (v >= 1e6) return `${(v / 1e6).toFixed(2)}M`;
  if (v >= 1e3) return `${(v / 1e3).toFixed(1)}K`;
  return String(Math.round(v));
}

export const InteractiveCandlestickChart = forwardRef<
  InteractiveChartHandle,
  InteractiveCandlestickChartProps
>(function InteractiveCandlestickChart(
  {
    ohlcv,
    loading,
    error,
    onRetry,
    timeframe,
    language,
    t,
    showZones,
    plottedZones,
    onClearZones,
    emaEnabled,
    onToggleEma,
    fullView = false,
  },
  ref
) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const candleSeriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null);
  const volumeSeriesRef = useRef<ISeriesApi<'Histogram'> | null>(null);
  const ema20SeriesRef = useRef<ISeriesApi<'Line'> | null>(null);
  const ema50SeriesRef = useRef<ISeriesApi<'Line'> | null>(null);
  const ema200SeriesRef = useRef<ISeriesApi<'Line'> | null>(null);
  const zonesRef = useRef<ChartAnalystZone[]>([]);
  const showZonesRef = useRef<boolean>(false);

  const [hovered, setHovered] = useState<{
    open: number;
    high: number;
    low: number;
    close: number;
    volume: number;
  } | null>(null);
  const [zoneRects, setZoneRects] = useState<ZoneBandRect[]>([]);
  const [priceScaleWidth, setPriceScaleWidth] = useState<number>(62);

  zonesRef.current = plottedZones;
  showZonesRef.current = showZones;

  const recomputeZoneRects = useCallback(() => {
    const series = candleSeriesRef.current;
    const el = containerRef.current;
    if (!series || !el || !showZonesRef.current || zonesRef.current.length === 0) {
      setZoneRects([]);
      return;
    }
    const maxH = el.clientHeight;
    if (maxH <= 0) return;

    try {
      const chart = chartRef.current;
      if (chart) {
        const measured = Math.round(chart.priceScale('right').width());
        if (Number.isFinite(measured) && measured > 20) {
          setPriceScaleWidth(measured);
        }
      }

      const next: ZoneBandRect[] = [];
      zonesRef.current.forEach((z, idx) => {
        const yHigh = series.priceToCoordinate(z.highPrice);
        const yLow = series.priceToCoordinate(z.lowPrice);
        if (yHigh === null || yLow === null) return;

        const rawTop = Math.min(yHigh, yLow);
        const rawBottom = Math.max(yHigh, yLow);
        const height = Math.max(8, rawBottom - rawTop);
        const top = rawBottom - height;

        if (top + height < 0 || top > maxH) return;
        const clampedTop = Math.max(0, top);
        const clampedBottom = Math.min(maxH, top + height);
        next.push({
          key: `${z.type}-${z.lowPrice}-${z.highPrice}-${idx}`,
          type: z.type,
          label: z.label,
          lowPrice: z.lowPrice,
          highPrice: z.highPrice,
          top: clampedTop,
          height: Math.max(6, clampedBottom - clampedTop),
        });
      });
      setZoneRects(next);
    } catch {
      // Chart may have been disposed mid-frame
    }
  }, []);

  useImperativeHandle(ref, () => ({
    captureSnapshot: () => {
      const chart = chartRef.current;
      if (!chart) return null;
      try {
        const canvas = chart.takeScreenshot();
        if (!canvas) return null;
        return canvas.toDataURL('image/png');
      } catch {
        return null;
      }
    },
  }));

  // Initialize chart once
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const chart = createChart(el, {
      width: el.clientWidth || 720,
      height: el.clientHeight || 460,
      layout: {
        background: { type: ColorType.Solid, color: '#121721' },
        textColor: '#94A3B8',
        fontFamily: "'IBM Plex Mono', monospace",
        fontSize: 11,
      },
      grid: {
        vertLines: { color: 'rgba(255,255,255,0.04)' },
        horzLines: { color: 'rgba(255,255,255,0.04)' },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: { color: 'rgba(148,163,184,0.35)', width: 1, labelBackgroundColor: '#1E293B' },
        horzLine: { color: 'rgba(148,163,184,0.35)', width: 1, labelBackgroundColor: '#1E293B' },
      },
      rightPriceScale: {
        borderColor: 'rgba(255,255,255,0.08)',
        scaleMargins: { top: 0.1, bottom: 0.24 },
      },
      timeScale: {
        borderColor: 'rgba(255,255,255,0.08)',
        timeVisible: true,
        secondsVisible: false,
      },
    });

    const candleSeries = chart.addSeries(CandlestickSeries, {
      upColor: '#10B981',
      downColor: '#F43F5E',
      borderUpColor: '#10B981',
      borderDownColor: '#F43F5E',
      wickUpColor: '#34D399',
      wickDownColor: '#FB7185',
      priceFormat: { type: 'price', precision: 0, minMove: 1 },
    });

    const volumeSeries = chart.addSeries(HistogramSeries, {
      priceFormat: { type: 'volume' },
      priceScaleId: '',
      lastValueVisible: false,
      priceLineVisible: false,
    });
    volumeSeries.priceScale().applyOptions({
      scaleMargins: { top: 0.8, bottom: 0 },
    });

    const ema20Series = chart.addSeries(LineSeries, {
      color: '#F59E0B',
      lineWidth: 2,
      priceLineVisible: false,
      lastValueVisible: false,
      crosshairMarkerVisible: false,
    });
    const ema50Series = chart.addSeries(LineSeries, {
      color: '#38BDF8',
      lineWidth: 2,
      priceLineVisible: false,
      lastValueVisible: false,
      crosshairMarkerVisible: false,
    });
    const ema200Series = chart.addSeries(LineSeries, {
      color: '#A78BFA',
      lineWidth: 2,
      priceLineVisible: false,
      lastValueVisible: false,
      crosshairMarkerVisible: false,
    });

    chartRef.current = chart;
    candleSeriesRef.current = candleSeries;
    volumeSeriesRef.current = volumeSeries;
    ema20SeriesRef.current = ema20Series;
    ema50SeriesRef.current = ema50Series;
    ema200SeriesRef.current = ema200Series;

    let disposed = false;
    let resizeRaf = 0;
    let zoneRaf = 0;

    const scheduleZoneRecompute = () => {
      if (disposed) return;
      cancelAnimationFrame(zoneRaf);
      zoneRaf = requestAnimationFrame(() => {
        if (!disposed) recomputeZoneRects();
      });
    };

    const ro = new ResizeObserver((entries) => {
      const last = entries[entries.length - 1];
      if (!last || disposed) return;
      const w = Math.floor(last.contentRect.width);
      const h = Math.floor(last.contentRect.height);
      if (w <= 0 || h <= 0) return;
      cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(() => {
        if (disposed) return;
        try {
          chart.applyOptions({ width: w, height: h });
          scheduleZoneRecompute();
        } catch {
          // Ignore resize after dispose
        }
      });
    });
    ro.observe(el);

    chart.timeScale().subscribeVisibleLogicalRangeChange(scheduleZoneRecompute);

    // Periodically refresh zone band coordinates when user drags Y price scale
    const handlePointerMove = () => {
      if (showZonesRef.current && zonesRef.current.length > 0) {
        scheduleZoneRecompute();
      }
    };
    el.addEventListener('pointermove', handlePointerMove);
    el.addEventListener('wheel', handlePointerMove, { passive: true });

    chart.subscribeCrosshairMove((param: MouseEventParams<Time>) => {
      if (disposed) return;
      if (!param.time || !param.seriesData) {
        setHovered(null);
        return;
      }
      const candlePoint = param.seriesData.get(candleSeries) as OhlcvCandle | undefined;
      const volPoint = param.seriesData.get(volumeSeries) as { value?: number } | undefined;
      if (candlePoint && Number.isFinite(candlePoint.close)) {
        setHovered({
          open: candlePoint.open,
          high: candlePoint.high,
          low: candlePoint.low,
          close: candlePoint.close,
          volume: volPoint?.value ?? 0,
        });
      } else {
        setHovered(null);
      }
    });

    return () => {
      disposed = true;
      cancelAnimationFrame(resizeRaf);
      cancelAnimationFrame(zoneRaf);
      el.removeEventListener('pointermove', handlePointerMove);
      el.removeEventListener('wheel', handlePointerMove);
      ro.disconnect();
      chart.remove();
      chartRef.current = null;
      candleSeriesRef.current = null;
      volumeSeriesRef.current = null;
      ema20SeriesRef.current = null;
      ema50SeriesRef.current = null;
      ema200SeriesRef.current = null;
    };
  }, [recomputeZoneRects]);

  // Sync OHLCV & EMA data
  useEffect(() => {
    const chart = chartRef.current;
    const candleSeries = candleSeriesRef.current;
    const volumeSeries = volumeSeriesRef.current;
    const ema20Series = ema20SeriesRef.current;
    const ema50Series = ema50SeriesRef.current;
    const ema200Series = ema200SeriesRef.current;
    if (!chart || !candleSeries || !volumeSeries || !ema20Series || !ema50Series || !ema200Series) {
      return;
    }

    if (!ohlcv || ohlcv.candles.length === 0) {
      candleSeries.setData([]);
      volumeSeries.setData([]);
      ema20Series.setData([]);
      ema50Series.setData([]);
      ema200Series.setData([]);
      setZoneRects([]);
      return;
    }

    const candlesData = ohlcv.candles.map((c) => ({
      time: c.time as UTCTimestamp,
      open: c.open,
      high: c.high,
      low: c.low,
      close: c.close,
    }));
    const volumeData = ohlcv.candles.map((c) => ({
      time: c.time as UTCTimestamp,
      value: c.volume,
      color: c.close >= c.open ? 'rgba(16, 185, 129, 0.32)' : 'rgba(244, 63, 94, 0.32)',
    }));

    candleSeries.setData(candlesData);
    volumeSeries.setData(volumeData);

    const buildLineData = (series: Array<number | null>) =>
      ohlcv.candles
        .map((c, idx) =>
          series[idx] !== null && Number.isFinite(series[idx] as number)
            ? { time: c.time as UTCTimestamp, value: series[idx] as number }
            : null
        )
        .filter((item): item is { time: UTCTimestamp; value: number } => item !== null);

    ema20Series.setData(emaEnabled.ema20 ? buildLineData(ohlcv.emaSeries.ema20) : []);
    ema50Series.setData(emaEnabled.ema50 ? buildLineData(ohlcv.emaSeries.ema50) : []);
    ema200Series.setData(emaEnabled.ema200 ? buildLineData(ohlcv.emaSeries.ema200) : []);

    chart.timeScale().applyOptions({
      timeVisible: timeframe !== 'D' && timeframe !== 'W',
      secondsVisible: false,
    });
    chart.timeScale().fitContent();
    requestAnimationFrame(() => recomputeZoneRects());
  }, [ohlcv, timeframe, emaEnabled, recomputeZoneRects]);

  // Recompute overlay bands whenever zones or visibility change
  useEffect(() => {
    const id = requestAnimationFrame(() => recomputeZoneRects());
    const tId = setTimeout(() => recomputeZoneRects(), 80);
    return () => {
      cancelAnimationFrame(id);
      clearTimeout(tId);
    };
  }, [showZones, plottedZones, recomputeZoneRects]);

  const latestCandle = ohlcv?.candles?.[ohlcv.candles.length - 1] ?? null;
  const activeBar = hovered ?? (latestCandle
    ? {
        open: latestCandle.open,
        high: latestCandle.high,
        low: latestCandle.low,
        close: latestCandle.close,
        volume: latestCandle.volume,
      }
    : null);
  const barUp = activeBar ? activeBar.close >= activeBar.open : true;

  return (
    <div className="rounded-xl bg-[#121721] border border-white/[0.08] overflow-hidden flex flex-col">
      {/* Compact OHLCV + EMA Toggle Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 border-b border-white/[0.07] bg-[#0F141D]">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] tabular-nums">
          {activeBar ? (
            <>
              <span className="text-slate-400">
                O <span className="text-slate-200">{fmtPrice(activeBar.open)}</span>
              </span>
              <span className="text-slate-400">
                H <span className="text-slate-200">{fmtPrice(activeBar.high)}</span>
              </span>
              <span className="text-slate-400">
                L <span className="text-slate-200">{fmtPrice(activeBar.low)}</span>
              </span>
              <span className="text-slate-400">
                C{' '}
                <span className={barUp ? 'text-emerald-400 font-semibold' : 'text-rose-400 font-semibold'}>
                  {fmtPrice(activeBar.close)}
                </span>
              </span>
              <span className="text-slate-400">
                V <span className="text-slate-200">{fmtCompactVol(activeBar.volume)}</span>
              </span>
            </>
          ) : (
            <span className="text-slate-500">OHLCV</span>
          )}
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {(['ema20', 'ema50', 'ema200'] as const).map((key) => {
            const meta =
              key === 'ema20'
                ? { label: 'EMA 20', color: 'bg-amber-400', val: ohlcv?.latestEmas.ema20 }
                : key === 'ema50'
                  ? { label: 'EMA 50', color: 'bg-sky-400', val: ohlcv?.latestEmas.ema50 }
                  : { label: 'EMA 200', color: 'bg-violet-400', val: ohlcv?.latestEmas.ema200 };
            const on = emaEnabled[key];
            return (
              <button
                key={key}
                type="button"
                onClick={() => onToggleEma(key)}
                aria-pressed={on}
                className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-[11px] font-mono transition-colors cursor-pointer whitespace-nowrap shrink-0 border ${
                  on
                    ? 'bg-white/[0.06] border-white/[0.14] text-slate-100'
                    : 'bg-transparent border-white/[0.06] text-slate-500 hover:text-slate-300'
                }`}
              >
                <span className={`w-2 h-0.5 rounded-full ${on ? meta.color : 'bg-slate-600'}`} />
                <span>{meta.label}</span>
                {on && meta.val != null && (
                  <span className="text-slate-400 hidden sm:inline">{fmtPrice(meta.val)}</span>
                )}
                {on ? (
                  <Eye className="w-3 h-3 text-slate-400" aria-hidden="true" />
                ) : (
                  <EyeOff className="w-3 h-3 text-slate-600" aria-hidden="true" />
                )}
              </button>
            );
          })}

          {showZones && plottedZones.length > 0 && (
            <button
              type="button"
              onClick={onClearZones}
              className="px-2 py-1 rounded-md text-[11px] font-medium bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/25 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {t.analystClearZones}
            </button>
          )}
        </div>
      </div>

      {/* Canvas Container + Zone Band Overlay */}
      <div
        className={`relative w-full bg-[#121721] ${
          fullView ? 'h-[calc(100vh-92px)]' : 'h-[460px] lg:h-[520px]'
        }`}
      >
        <div ref={containerRef} className="w-full h-full" />

        {/* Horizontal Shaded Zone Bands (z-10 above canvas, pointer-events-none so chart stays interactive) */}
        {showZones && zoneRects.length > 0 && (
          <div
            className="absolute inset-y-0 left-0 pointer-events-none overflow-hidden z-10"
            style={{ right: `${priceScaleWidth}px` }}
          >
            {zoneRects.map((band) => {
              const style = ZONE_STYLES[band.type];
              return (
                <div
                  key={band.key}
                  data-zone-band={band.type}
                  className="absolute left-0 right-0 flex items-center"
                  style={{
                    top: `${band.top}px`,
                    height: `${band.height}px`,
                    backgroundColor: style.bg,
                    borderTop: `1.5px dashed ${style.border}`,
                    borderBottom: `1.5px dashed ${style.border}`,
                  }}
                >
                  <span
                    className="ml-2 px-1.5 py-0.5 rounded font-mono text-[10px] font-semibold whitespace-nowrap bg-[#0B0E14]/80 border"
                    style={{
                      color: style.text,
                      borderColor: style.border,
                    }}
                  >
                    {band.label} · {fmtPrice(band.lowPrice)}–{fmtPrice(band.highPrice)}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {/* Loading Overlay */}
        {loading && (
          <div className="absolute inset-0 bg-[#121721]/80 backdrop-blur-[1px] flex flex-col items-center justify-center gap-2 z-20">
            <Loader2 className="w-6 h-6 text-emerald-400 animate-spin" aria-hidden="true" />
            <p className="text-xs text-slate-300">{t.chartLoadingOhlcv}</p>
          </div>
        )}

        {/* Error Overlay */}
        {!loading && error && (
          <div className="absolute inset-0 bg-[#121721]/95 flex flex-col items-center justify-center gap-3 p-6 text-center z-20">
            <p className="text-sm font-medium text-rose-300">{error}</p>
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-500 text-[#0B0E14] text-xs font-semibold hover:bg-emerald-400 transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              {t.retryBtn}
            </button>
          </div>
        )}
      </div>
    </div>
  );
});
