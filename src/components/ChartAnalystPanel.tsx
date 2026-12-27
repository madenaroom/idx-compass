import { useRef } from 'react';
import {
  Activity,
  Camera,
  ChevronRight,
  ImagePlus,
  Layers,
  Lightbulb,
  Loader2,
  MapPin,
  Minus,
  PanelRightClose,
  RefreshCw,
  Sparkles,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import type {
  ChartAnalystResponse,
  ChartTimeframe,
  ExperienceLevel,
  Language,
  MultiTimeframeBiasItem,
  ZoneType,
} from '../types/idx';
import type { TranslationDict } from '../i18n/translations';
import { formatTimeframeLabel } from '../utils/ohlcvAnalysis';
import { SourceModeBadge } from './SourceModeBadge';

interface ChartAnalystPanelProps {
  ticker: string;
  timeframe: ChartTimeframe;
  language: Language;
  experienceLevel: ExperienceLevel;
  t: TranslationDict;
  analysis: ChartAnalystResponse | null;
  loading: boolean;
  error: string | null;
  hasOhlcv: boolean;
  autoRefresh: boolean;
  onToggleAutoRefresh: () => void;
  includeSnapshot: boolean;
  onToggleSnapshot: () => void;
  uploadedImageName: string | null;
  uploadError: string | null;
  onUploadImage: (file: File) => void;
  onClearUploadedImage: () => void;
  mtfBias: MultiTimeframeBiasItem[];
  mtfLoading: boolean;
  onAnalyze: () => void;
  zonesPlotted: boolean;
  onTogglePlotZones: () => void;
  onCollapseDesktop?: () => void;
  isMobileDrawer?: boolean;
  onCloseMobile?: () => void;
  onAskCoach: (topicPrompt: string) => void;
}

function fmtIdr(val: number): string {
  if (!Number.isFinite(val)) return '—';
  return `Rp ${Math.round(val).toLocaleString('id-ID')}`;
}

function getZoneMeta(type: ZoneType, t: TranslationDict) {
  switch (type) {
    case 'support':
      return {
        label: t.analystZoneSupport,
        dot: 'bg-emerald-400',
        priceText: 'text-emerald-300',
      };
    case 'demand':
      return {
        label: t.analystZoneDemand,
        dot: 'bg-sky-400',
        priceText: 'text-sky-300',
      };
    case 'resistance':
      return {
        label: t.analystZoneResistance,
        dot: 'bg-rose-400',
        priceText: 'text-rose-300',
      };
    case 'supply':
      return {
        label: t.analystZoneSupply,
        dot: 'bg-amber-400',
        priceText: 'text-amber-300',
      };
  }
}

export function ChartAnalystPanel({
  ticker,
  timeframe,
  language,
  experienceLevel,
  t,
  analysis,
  loading,
  error,
  hasOhlcv,
  autoRefresh,
  onToggleAutoRefresh,
  includeSnapshot,
  onToggleSnapshot,
  uploadedImageName,
  uploadError,
  onUploadImage,
  onClearUploadedImage,
  mtfBias,
  mtfLoading,
  onAnalyze,
  zonesPlotted,
  onTogglePlotZones,
  onCollapseDesktop,
  isMobileDrawer = false,
  onCloseMobile,
  onAskCoach,
}: ChartAnalystPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const tfLabel = formatTimeframeLabel(timeframe);
  const regime = analysis?.trendDirection?.regime;
  const showMtf = experienceLevel === 'intermediate' || experienceLevel === 'expert';

  const regimeBadge =
    regime === 'uptrend'
      ? {
          cls: 'text-emerald-300',
          icon: <TrendingUp className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />,
          label: t.analystTrendUp,
        }
      : regime === 'downtrend'
        ? {
            cls: 'text-rose-300',
            icon: <TrendingDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />,
            label: t.analystTrendDown,
          }
        : {
            cls: 'text-amber-300',
            icon: <Minus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />,
            label: t.analystTrendSideways,
          };

  return (
    <div
      className={`flex flex-col bg-[#121721] border border-white/[0.08] overflow-hidden ${
        isMobileDrawer ? 'rounded-t-2xl max-h-[82vh] h-full' : 'rounded-xl h-full'
      }`}
    >
      {/* Header */}
      <div className="px-4 py-3 border-b border-white/[0.07] bg-[#0F141D] flex items-center justify-between gap-2 shrink-0">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
            <h2 className="font-display text-sm font-semibold text-white truncate">
              {t.analystTitle}
            </h2>
            <span className="font-mono text-[11px] text-slate-400 shrink-0">
              {ticker} · {tfLabel}
            </span>
          </div>
          <p className="text-[11px] text-slate-400 truncate mt-0.5">{t.analystSubtitle}</p>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {!isMobileDrawer && onCollapseDesktop && (
            <button
              type="button"
              onClick={onCollapseDesktop}
              title={t.analystCollapse}
              aria-label={t.analystCollapse}
              className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
            >
              <PanelRightClose className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
          {isMobileDrawer && onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label={t.closeDrawer}
              className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Multi-Timeframe Alignment Strip (Intermediate / Expert) */}
      {showMtf && (
        <div className="px-4 py-2 border-b border-white/[0.06] bg-[#0E131D]">
          <div className="flex items-center justify-between gap-2 mb-1">
            <span className="text-[11px] text-slate-400 font-medium">{t.analystMtfTitle}</span>
            {mtfLoading && <Loader2 className="w-3 h-3 text-slate-500 animate-spin" aria-hidden="true" />}
          </div>
          {mtfBias.length > 0 ? (
            <div className="grid grid-cols-4 gap-1.5">
              {mtfBias.map((item) => {
                const color =
                  item.regime === 'uptrend'
                    ? 'text-emerald-300'
                    : item.regime === 'downtrend'
                      ? 'text-rose-300'
                      : 'text-amber-300';
                const shortRegime =
                  item.regime === 'uptrend'
                    ? '▲'
                    : item.regime === 'downtrend'
                      ? '▼'
                      : '—';
                return (
                  <div
                    key={item.timeframe}
                    className="rounded bg-white/[0.03] px-2 py-1 text-center font-mono text-[11px]"
                  >
                    <span className="text-slate-400 block leading-tight">
                      {formatTimeframeLabel(item.timeframe)}
                    </span>
                    <span className={`font-semibold ${color}`}>{shortRegime}</span>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-[11px] text-slate-500">—</div>
          )}
        </div>
      )}

      {/* Controls */}
      <div className="px-4 py-2.5 border-b border-white/[0.07] space-y-2.5 shrink-0 bg-[#121721]">
        <button
          type="button"
          onClick={onAnalyze}
          disabled={loading || !hasOhlcv}
          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-emerald-500 text-[#0B0E14] text-xs font-semibold hover:bg-emerald-400 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
        >
          {loading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <Activity className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          <span>{loading ? t.analystAnalyzing : t.analystRunBtn}</span>
        </button>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <label className="inline-flex items-center gap-2 text-slate-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={autoRefresh}
              onChange={onToggleAutoRefresh}
              className="accent-emerald-500 w-3.5 h-3.5 rounded cursor-pointer"
            />
            <span className="whitespace-nowrap">{t.analystAutoRefresh}</span>
          </label>

          <label className="inline-flex items-center gap-1.5 text-slate-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={includeSnapshot}
              onChange={onToggleSnapshot}
              className="accent-emerald-500 w-3.5 h-3.5 rounded cursor-pointer"
            />
            <Camera className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
            <span className="whitespace-nowrap">{t.analystSnapshotToggle}</span>
          </label>
        </div>

        {/* Optional User Image Upload (helpful for TradingView Embed mode) */}
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onUploadImage(file);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
          >
            <ImagePlus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{uploadedImageName ? t.analystUploadReady : t.analystUploadBtn}</span>
          </button>

          {uploadedImageName && (
            <button
              type="button"
              onClick={onClearUploadedImage}
              className="text-rose-300 hover:text-rose-200 cursor-pointer"
            >
              {t.analystUploadClear}
            </button>
          )}
        </div>
        {uploadError && <p className="text-[11px] text-rose-300">{uploadError}</p>}
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
        {loading && (
          <div className="space-y-3" aria-live="polite">
            {[1, 2, 3].map((i) => (
              <div key={i} className="rounded-lg bg-[#0F141D] border border-white/[0.06] p-3.5 space-y-2 animate-pulse">
                <div className="h-3.5 w-28 bg-white/[0.08] rounded" />
                <div className="h-4 w-full bg-white/[0.05] rounded" />
                <div className="h-3 w-4/5 bg-white/[0.05] rounded" />
              </div>
            ))}
          </div>
        )}

        {!loading && error && (
          <div className="rounded-lg bg-rose-500/10 border border-rose-500/25 p-3.5 text-center space-y-2.5">
            <p className="text-xs text-rose-200">{error}</p>
            <button
              type="button"
              onClick={onAnalyze}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white/[0.08] text-white text-xs font-medium hover:bg-white/[0.14] transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" aria-hidden="true" />
              {t.retryBtn}
            </button>
          </div>
        )}

        {!loading && !error && !analysis && (
          <div className="h-full min-h-[220px] flex flex-col items-center justify-center text-center px-4 py-8 gap-2.5">
            <div className="w-10 h-10 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-emerald-400" aria-hidden="true" />
            </div>
            <h3 className="text-sm font-semibold text-white">{t.analystEmptyTitle}</h3>
            <p className="text-xs text-slate-400 leading-relaxed max-w-[260px]">
              {t.analystEmptyDesc}
            </p>
          </div>
        )}

        {!loading && !error && analysis && (
          <>
            <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-slate-400 px-0.5">
              <span>
                {analysis.candleCountAnalyzed} {t.analystCandlesLabel} · {formatTimeframeLabel(analysis.timeframe)}
                {analysis.usedSnapshot ? ` · ${t.analystVisionUsed}` : ''}
              </span>
              <SourceModeBadge mode={analysis.sourceMode} t={t} className="font-sans" />
            </div>

            {/* Card 1: Trend Direction */}
            <section className="rounded-lg bg-[#0F141D] border border-white/[0.08] p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                  <TrendingUp className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
                  {t.analystCardTrend}
                </h3>
                <span className={`inline-flex items-center gap-1 text-[11px] font-semibold whitespace-nowrap shrink-0 ${regimeBadge.cls}`}>
                  {regimeBadge.icon}
                  {regimeBadge.label}
                </span>
              </div>

              <div className="text-xs font-medium text-white">
                {analysis.trendDirection.structureLabel}
              </div>

              <div className="text-[11px] text-slate-400 border-t border-white/[0.06] pt-2">
                <span>{t.analystStrength}:</span>{' '}
                <span className="text-slate-200 font-medium">{analysis.trendDirection.strength}</span>
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                <span className="text-slate-500">{t.analystMaAlignment}:</span>{' '}
                {analysis.trendDirection.maAlignment}
              </p>
              <p className="text-xs text-slate-300 leading-relaxed">
                {analysis.trendDirection.explanation}
              </p>
            </section>

            {/* Card 2: Key Zones */}
            <section className="rounded-lg bg-[#0F141D] border border-white/[0.08] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
                  {t.analystCardZones}
                </h3>

                {analysis.keyZones.zones.length > 0 && (
                  <button
                    type="button"
                    onClick={onTogglePlotZones}
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 border ${
                      zonesPlotted
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                        : 'bg-white/[0.06] text-slate-200 border-white/[0.12] hover:bg-white/[0.12]'
                    }`}
                  >
                    <MapPin className="w-3 h-3 shrink-0" aria-hidden="true" />
                    {zonesPlotted ? t.analystClearZones : t.analystPlotZones}
                  </button>
                )}
              </div>

              <div className="divide-y divide-white/[0.06]">
                {analysis.keyZones.zones.map((zone, idx) => {
                  const meta = getZoneMeta(zone.type, t);
                  return (
                    <div key={`${zone.type}-${zone.lowPrice}-${idx}`} className="py-2 first:pt-0 last:pb-0 space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-200 font-medium truncate">
                          <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${meta.dot}`} />
                          <span>{meta.label}</span>
                          {zone.label && <span className="text-slate-400 font-normal truncate">· {zone.label}</span>}
                        </span>
                        <span className={`font-mono text-[11px] tabular-nums font-semibold whitespace-nowrap shrink-0 ${meta.priceText}`}>
                          {fmtIdr(zone.lowPrice)} – {fmtIdr(zone.highPrice)}
                        </span>
                      </div>
                      {zone.strength && (
                        <p className="text-[11px] text-slate-400 pl-3">{zone.strength}</p>
                      )}
                    </div>
                  );
                })}
              </div>

              {analysis.keyZones.note && (
                <p className="text-[11px] text-slate-400 border-t border-white/[0.06] pt-2 leading-relaxed">
                  {analysis.keyZones.note}
                </p>
              )}
            </section>

            {/* Card 3: Candle Reaction */}
            <section className="rounded-lg bg-[#0F141D] border border-white/[0.08] p-3.5 space-y-2.5">
              <h3 className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
                {t.analystCardReaction}
              </h3>

              <p className="text-xs font-medium text-white leading-snug">
                {analysis.candleReaction.headline}
              </p>

              {analysis.candleReaction.patternsDetected.length > 0 && (
                <div className="space-y-2">
                  {analysis.candleReaction.patternsDetected.map((pat, idx) => (
                    <div
                      key={`${pat.name}-${idx}`}
                      className="rounded-md bg-white/[0.03] border border-white/[0.06] p-2.5 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-slate-100">{pat.name}</span>
                        <span className="text-[11px] font-mono text-slate-400 truncate">{pat.location}</span>
                      </div>
                      <p className="text-[11px] text-slate-300 leading-relaxed">{pat.interpretation}</p>
                      <p className="text-[11px] text-slate-400">
                        <span className="text-slate-500">{t.analystVolumeLabel}:</span>{' '}
                        {pat.volumeConfirmation}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              <p className="text-[11px] text-slate-300 border-t border-white/[0.06] pt-2 leading-relaxed">
                {analysis.candleReaction.volumeAssessment}
              </p>
            </section>

            {/* Conclusion */}
            <section className="rounded-lg bg-emerald-500/[0.06] border border-emerald-500/20 p-3.5 space-y-2.5">
              <h3 className="text-xs font-semibold text-emerald-300 flex items-center gap-1.5">
                <Lightbulb className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                {t.analystCardSummary}
              </h3>

              <p className="text-xs text-slate-100 leading-relaxed">{analysis.summary.bias}</p>

              <div className="space-y-1.5 text-[11px] border-t border-emerald-500/15 pt-2">
                <p className="text-slate-300 leading-relaxed">
                  <span className="text-emerald-300 font-semibold">{t.analystConfirm}:</span>{' '}
                  {analysis.summary.confirmCondition}
                </p>
                <p className="text-slate-300 leading-relaxed">
                  <span className="text-rose-300 font-semibold">{t.analystInvalidate}:</span>{' '}
                  {analysis.summary.invalidationCondition}
                </p>
              </div>

              <div className="rounded-md bg-[#0B0E14]/60 border border-white/[0.06] p-2.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-white">
                    {t.analystBeginnerTip}: {analysis.summary.beginnerTipTitle}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onAskCoach(`${analysis.summary.beginnerTipTitle} (${ticker} ${tfLabel})`)
                    }
                    className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-emerald-400 hover:text-emerald-300 cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    {t.askCoachShort}
                    <ChevronRight className="w-3 h-3" aria-hidden="true" />
                  </button>
                </div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  {analysis.summary.beginnerTip}
                </p>
              </div>

              <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                <span>{t.analystEduNote}</span>
                <span className="font-mono shrink-0">
                  {new Date(analysis.analyzedAt).toLocaleTimeString(
                    language === 'id' ? 'id-ID' : 'en-GB',
                    { hour: '2-digit', minute: '2-digit' }
                  )}
                </span>
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
