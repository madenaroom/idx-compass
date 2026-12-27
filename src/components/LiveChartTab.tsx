import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Maximize2,
  Minimize2,
  PanelRightOpen,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type {
  ChartAnalystResponse,
  ChartTimeframe,
  ExperienceLevel,
  Language,
  MultiTimeframeBiasItem,
  OhlcvResponse,
} from '../types/idx';
import type { TranslationDict } from '../i18n/translations';
import { getLocalizedApiError, isAbortError, postJson } from '../utils/api';
import {
  InteractiveCandlestickChart,
  type InteractiveChartHandle,
} from './InteractiveCandlestickChart';
import { TradingViewWidget } from './TradingViewWidget';
import { ChartAnalystPanel } from './ChartAnalystPanel';
import { ChartIntelPanel } from './ChartIntelPanel';

interface LiveChartTabProps {
  ticker: string;
  language: Language;
  experienceLevel: ExperienceLevel;
  fullView: boolean;
  onToggleFullView: (next: boolean) => void;
  onOhlcvMeta?: (meta: { lastPrice: number | null; atr14: number | null }) => void;
  t: TranslationDict;
  onAskCoach: (topicPrompt: string) => void;
}

const TIMEFRAMES: Array<{ value: ChartTimeframe; label: string }> = [
  { value: '5', label: '5m' },
  { value: '15', label: '15m' },
  { value: '60', label: '1H' },
  { value: '240', label: '4H' },
  { value: 'D', label: '1D' },
  { value: 'W', label: '1W' },
];

export function LiveChartTab({
  ticker,
  language,
  experienceLevel,
  fullView,
  onToggleFullView,
  onOhlcvMeta,
  t,
  onAskCoach,
}: LiveChartTabProps) {
  const [timeframe, setTimeframe] = useState<ChartTimeframe>('D');
  const [chartMode, setChartMode] = useState<'interactive' | 'tradingview'>('interactive');

  const [ohlcv, setOhlcv] = useState<OhlcvResponse | null>(null);
  const [ohlcvLoading, setOhlcvLoading] = useState(false);
  const [ohlcvError, setOhlcvError] = useState<string | null>(null);

  const [emaEnabled, setEmaEnabled] = useState({
    ema20: true,
    ema50: true,
    ema200: true,
  });

  const [analystOpenDesktop, setAnalystOpenDesktop] = useState(true);
  const [analystOpenMobile, setAnalystOpenMobile] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [includeSnapshot, setIncludeSnapshot] = useState(false);

  const [uploadedImageDataUrl, setUploadedImageDataUrl] = useState<string | null>(null);
  const [uploadedImageName, setUploadedImageName] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [mtfBias, setMtfBias] = useState<MultiTimeframeBiasItem[]>([]);
  const [mtfLoading, setMtfLoading] = useState(false);

  const [analysis, setAnalysis] = useState<ChartAnalystResponse | null>(null);
  const [analysisLoading, setAnalysisLoading] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [showZones, setShowZones] = useState(false);

  const chartHandleRef = useRef<InteractiveChartHandle | null>(null);
  const autoTriggerKeyRef = useRef<string>('');
  const ohlcvAbortRef = useRef<AbortController | null>(null);
  const analystAbortRef = useRef<AbortController | null>(null);
  const mtfAbortRef = useRef<AbortController | null>(null);

  const showMtf = experienceLevel === 'intermediate' || experienceLevel === 'expert';

  // Lock body scroll while Full View overlay is open
  useEffect(() => {
    if (!fullView) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [fullView]);

  const fetchOhlcvData = useCallback(
    async (sym: string, tf: ChartTimeframe) => {
      ohlcvAbortRef.current?.abort();
      const controller = new AbortController();
      ohlcvAbortRef.current = controller;

      setOhlcvLoading(true);
      setOhlcvError(null);
      try {
        const res = await postJson<OhlcvResponse>(
          '/api/ohlcv',
          { ticker: sym, timeframe: tf },
          { signal: controller.signal }
        );
        if (controller.signal.aborted) return;
        setOhlcv(res);
        onOhlcvMeta?.({ lastPrice: res.lastPrice, atr14: res.atr14 ?? null });
      } catch (err) {
        if (isAbortError(err)) return;
        setOhlcvError(getLocalizedApiError(err, t));
        setOhlcv(null);
      } finally {
        if (!controller.signal.aborted) {
          setOhlcvLoading(false);
        }
      }
    },
    [t, onOhlcvMeta]
  );

  useEffect(() => {
    analystAbortRef.current?.abort();
    setShowZones(false);
    setAnalysis(null);
    setAnalysisError(null);
    void fetchOhlcvData(ticker, timeframe);
    return () => {
      ohlcvAbortRef.current?.abort();
      analystAbortRef.current?.abort();
    };
  }, [ticker, timeframe, fetchOhlcvData]);

  // Fetch multi-timeframe bias for Intermediate / Expert
  useEffect(() => {
    if (!showMtf) {
      mtfAbortRef.current?.abort();
      setMtfBias([]);
      return;
    }
    mtfAbortRef.current?.abort();
    const controller = new AbortController();
    mtfAbortRef.current = controller;
    setMtfLoading(true);

    postJson<{ items: MultiTimeframeBiasItem[] }>(
      '/api/mtf-bias',
      { ticker },
      { signal: controller.signal }
    )
      .then((res) => {
        if (controller.signal.aborted) return;
        setMtfBias(Array.isArray(res.items) ? res.items : []);
      })
      .catch((err) => {
        if (!isAbortError(err)) setMtfBias([]);
      })
      .finally(() => {
        if (!controller.signal.aborted) setMtfLoading(false);
      });

    return () => {
      controller.abort();
    };
  }, [ticker, showMtf]);

  const runChartAnalyst = useCallback(
    async (dataOverride?: OhlcvResponse | null) => {
      const targetData = dataOverride ?? ohlcv;
      if (!targetData || targetData.candles.length < 5) return;

      analystAbortRef.current?.abort();
      const controller = new AbortController();
      analystAbortRef.current = controller;

      setAnalysisLoading(true);
      setAnalysisError(null);

      let snapshotBase64: string | null = uploadedImageDataUrl;
      if (!snapshotBase64 && includeSnapshot && chartMode === 'interactive' && chartHandleRef.current) {
        snapshotBase64 = chartHandleRef.current.captureSnapshot();
      }

      try {
        const res = await postJson<ChartAnalystResponse>(
          '/api/chart-analyst',
          {
            ticker: targetData.ticker,
            timeframe: targetData.timeframe,
            language,
            candles: targetData.candles.slice(-80),
            emas: targetData.latestEmas,
            swingHighs: targetData.swingHighs,
            swingLows: targetData.swingLows,
            volumeSpikes: targetData.volumeSpikes,
            snapshotBase64,
          },
          { signal: controller.signal }
        );
        if (controller.signal.aborted) return;
        setAnalysis(res);
      } catch (err) {
        if (isAbortError(err)) return;
        setAnalysisError(getLocalizedApiError(err, t));
      } finally {
        if (!controller.signal.aborted) {
          setAnalysisLoading(false);
        }
      }
    },
    [ohlcv, uploadedImageDataUrl, includeSnapshot, chartMode, language, t]
  );

  useEffect(() => {
    if (!autoRefresh || !ohlcv || ohlcvLoading) return;
    if (ohlcv.ticker !== ticker || ohlcv.timeframe !== timeframe) return;
    const key = `${ticker}_${timeframe}_${language}_${ohlcv.fetchedAt}`;
    if (autoTriggerKeyRef.current === key) return;
    autoTriggerKeyRef.current = key;
    void runChartAnalyst(ohlcv);
  }, [autoRefresh, ohlcv, ohlcvLoading, ticker, timeframe, language, runChartAnalyst]);

  useEffect(() => {
    if (analysis && analysis.language !== language && !autoRefresh) {
      setAnalysis(null);
      setShowZones(false);
    }
  }, [language, analysis, autoRefresh]);

  const handleToggleEma = (key: 'ema20' | 'ema50' | 'ema200') => {
    setEmaEnabled((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleTogglePlotZones = () => {
    if (!analysis?.keyZones?.zones?.length) return;
    setShowZones((prev) => !prev);
    if (chartMode === 'tradingview') {
      setChartMode('interactive');
    }
  };

  const handleUploadImage = (file: File) => {
    const allowed = ['image/png', 'image/jpeg', 'image/webp'];
    if (!allowed.includes(file.type) || file.size > 2 * 1024 * 1024) {
      setUploadError(t.analystUploadInvalid);
      return;
    }
    setUploadError(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setUploadedImageDataUrl(reader.result);
        setUploadedImageName(file.name);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleClearUploadedImage = () => {
    setUploadedImageDataUrl(null);
    setUploadedImageName(null);
    setUploadError(null);
  };

  const plottedZones = showZones && analysis?.keyZones?.zones ? analysis.keyZones.zones : [];

  const controlsBar = (
    <div className="flex flex-wrap items-center gap-2">
      {/* Timeframe Selector */}
      <div
        className="flex items-center gap-0.5 p-1 rounded-lg bg-[#121721] border border-white/[0.08]"
        role="group"
        aria-label={t.timeframeLabel}
      >
        {TIMEFRAMES.map((tf) => {
          const active = timeframe === tf.value;
          return (
            <button
              key={tf.value}
              type="button"
              onClick={() => setTimeframe(tf.value)}
              aria-pressed={active}
              className={`px-2.5 py-1 rounded-md font-mono text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-emerald-500 text-[#0B0E14] font-semibold'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              {tf.label}
            </button>
          );
        })}
      </div>

      {/* Chart Engine Switch */}
      <div className="flex items-center gap-0.5 p-1 rounded-lg bg-[#121721] border border-white/[0.08]">
        <button
          type="button"
          onClick={() => setChartMode('interactive')}
          aria-pressed={chartMode === 'interactive'}
          className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            chartMode === 'interactive'
              ? 'bg-white/[0.12] text-white'
              : 'text-slate-400 hover:text-slate-100'
          }`}
        >
          {t.chartModeInteractive}
        </button>
        <button
          type="button"
          onClick={() => setChartMode('tradingview')}
          aria-pressed={chartMode === 'tradingview'}
          className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            chartMode === 'tradingview'
              ? 'bg-white/[0.12] text-white'
              : 'text-slate-400 hover:text-slate-100'
          }`}
        >
          {t.chartModeTv}
        </button>
      </div>

      {/* Full-Stretch Toggle */}
      <button
        type="button"
        onClick={() => onToggleFullView(!fullView)}
        aria-pressed={fullView}
        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#121721] border border-white/[0.1] hover:border-emerald-500/40 text-xs font-medium text-slate-200 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        {fullView ? (
          <>
            <Minimize2 className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
            <span>{t.chartExitFullView}</span>
          </>
        ) : (
          <>
            <Maximize2 className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
            <span>{t.chartFullView}</span>
          </>
        )}
      </button>

      {!fullView && !analystOpenDesktop && (
        <button
          type="button"
          onClick={() => setAnalystOpenDesktop(true)}
          className="hidden xl:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/25 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <PanelRightOpen className="w-3.5 h-3.5" aria-hidden="true" />
          {t.analystOpenBtn}
        </button>
      )}

      {!fullView && (
        <button
          type="button"
          onClick={() => setAnalystOpenMobile(true)}
          className="xl:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 text-[#0B0E14] text-xs font-semibold hover:bg-emerald-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
          {t.analystOpenBtn}
        </button>
      )}
    </div>
  );

  // Full-Stretch Viewport Mode
  if (fullView) {
    return (
      <div className="fixed inset-0 z-40 bg-[#0B0E14] flex flex-col">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 border-b border-white/[0.08] bg-[#0B0E14] shrink-0">
          <div className="flex items-center gap-2.5">
            <span className="font-mono text-sm font-semibold text-white">{ticker}.JK</span>
            {ohlcv?.lastPrice != null && (
              <span className="font-mono text-xs text-slate-300 tabular-nums">
                Rp {Math.round(ohlcv.lastPrice).toLocaleString('id-ID')}
                {ohlcv.changePct != null && (
                  <span
                    className={`ml-1.5 font-semibold ${
                      ohlcv.changePct >= 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {ohlcv.changePct >= 0 ? '+' : ''}
                    {ohlcv.changePct.toFixed(2)}%
                  </span>
                )}
              </span>
            )}
          </div>
          {controlsBar}
        </div>
        <div className="flex-1 min-h-0">
          {chartMode === 'interactive' ? (
            <InteractiveCandlestickChart
              ref={chartHandleRef}
              ohlcv={ohlcv}
              loading={ohlcvLoading}
              error={ohlcvError}
              onRetry={() => void fetchOhlcvData(ticker, timeframe)}
              timeframe={timeframe}
              language={language}
              t={t}
              showZones={showZones}
              plottedZones={plottedZones}
              onClearZones={() => setShowZones(false)}
              emaEnabled={emaEnabled}
              onToggleEma={handleToggleEma}
              fullView
            />
          ) : (
            <TradingViewWidget
              ticker={ticker}
              timeframe={timeframe}
              language={language}
              t={t}
              fullView
            />
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Compact Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div>
          <h1 className="font-display text-lg font-semibold text-white flex flex-wrap items-baseline gap-2">
            <span>{chartMode === 'interactive' ? t.tabChart : t.chartTitle}</span>
            <span className="font-mono text-emerald-400">{ticker}.JK</span>
            {ohlcv?.lastPrice != null && (
              <span className="font-mono text-sm font-normal text-slate-300 tabular-nums">
                Rp {Math.round(ohlcv.lastPrice).toLocaleString('id-ID')}
                {ohlcv.changePct != null && (
                  <span
                    className={`ml-1.5 text-xs font-semibold ${
                      ohlcv.changePct >= 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {ohlcv.changePct >= 0 ? '+' : ''}
                    {ohlcv.changePct.toFixed(2)}%
                  </span>
                )}
              </span>
            )}
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            {chartMode === 'interactive' ? t.chartSubtitleInteractive : t.chartSubtitle}
          </p>
        </div>

        {controlsBar}
      </div>

      {/* Main Split: Live Chart + Collapsible AI Chart Analyst */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        <div
          className={`flex flex-col gap-2.5 ${
            analystOpenDesktop ? 'xl:col-span-8' : 'xl:col-span-12'
          }`}
        >
          {chartMode === 'interactive' ? (
            <InteractiveCandlestickChart
              ref={chartHandleRef}
              ohlcv={ohlcv}
              loading={ohlcvLoading}
              error={ohlcvError}
              onRetry={() => void fetchOhlcvData(ticker, timeframe)}
              timeframe={timeframe}
              language={language}
              t={t}
              showZones={showZones}
              plottedZones={plottedZones}
              onClearZones={() => setShowZones(false)}
              emaEnabled={emaEnabled}
              onToggleEma={handleToggleEma}
            />
          ) : (
            <TradingViewWidget
              ticker={ticker}
              timeframe={timeframe}
              language={language}
              t={t}
            />
          )}

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 text-[11px] leading-snug text-slate-400">
            <span>
              {chartMode === 'interactive' ? t.analystEduNote : t.indicatorsActiveNote}
            </span>
            <span className="inline-flex items-center gap-1.5 text-slate-300 shrink-0">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
              <span>{t.verifyPriceNotice}</span>
            </span>
          </div>
        </div>

        {analystOpenDesktop && (
          <div className="hidden xl:block xl:col-span-4 xl:max-h-[598px] min-h-[460px]">
            <ChartAnalystPanel
              ticker={ticker}
              timeframe={timeframe}
              language={language}
              experienceLevel={experienceLevel}
              t={t}
              analysis={analysis}
              loading={analysisLoading}
              error={analysisError}
              hasOhlcv={Boolean(ohlcv?.candles?.length)}
              autoRefresh={autoRefresh}
              onToggleAutoRefresh={() => setAutoRefresh((prev) => !prev)}
              includeSnapshot={includeSnapshot}
              onToggleSnapshot={() => setIncludeSnapshot((prev) => !prev)}
              uploadedImageName={uploadedImageName}
              uploadError={uploadError}
              onUploadImage={handleUploadImage}
              onClearUploadedImage={handleClearUploadedImage}
              mtfBias={mtfBias}
              mtfLoading={mtfLoading}
              onAnalyze={() => void runChartAnalyst()}
              zonesPlotted={showZones}
              onTogglePlotZones={handleTogglePlotZones}
              onCollapseDesktop={() => setAnalystOpenDesktop(false)}
              onAskCoach={onAskCoach}
            />
          </div>
        )}
      </div>

      {/* Market Context & Catalysts */}
      <ChartIntelPanel
        ticker={ticker}
        language={language}
        t={t}
        onAskCoach={onAskCoach}
      />

      {/* Mobile Bottom Drawer */}
      {analystOpenMobile && (
        <div
          className="fixed inset-0 z-50 xl:hidden flex flex-col justify-end bg-black/65 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-label={t.analystTitle}
        >
          <button
            type="button"
            className="flex-1 w-full cursor-default"
            aria-label={t.closeDrawer}
            onClick={() => setAnalystOpenMobile(false)}
          />
          <div className="w-full max-h-[84vh] h-[76vh]">
            <ChartAnalystPanel
              ticker={ticker}
              timeframe={timeframe}
              language={language}
              experienceLevel={experienceLevel}
              t={t}
              analysis={analysis}
              loading={analysisLoading}
              error={analysisError}
              hasOhlcv={Boolean(ohlcv?.candles?.length)}
              autoRefresh={autoRefresh}
              onToggleAutoRefresh={() => setAutoRefresh((prev) => !prev)}
              includeSnapshot={includeSnapshot}
              onToggleSnapshot={() => setIncludeSnapshot((prev) => !prev)}
              uploadedImageName={uploadedImageName}
              uploadError={uploadError}
              onUploadImage={handleUploadImage}
              onClearUploadedImage={handleClearUploadedImage}
              mtfBias={mtfBias}
              mtfLoading={mtfLoading}
              onAnalyze={() => void runChartAnalyst()}
              zonesPlotted={showZones}
              onTogglePlotZones={() => {
                handleTogglePlotZones();
                setAnalystOpenMobile(false);
              }}
              isMobileDrawer
              onCloseMobile={() => setAnalystOpenMobile(false)}
              onAskCoach={(prompt) => {
                setAnalystOpenMobile(false);
                onAskCoach(prompt);
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
