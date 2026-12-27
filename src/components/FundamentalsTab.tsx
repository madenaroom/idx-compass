import { useEffect, useRef, useState } from 'react';
import { AlertCircle, AlertTriangle, BarChart3, CheckCircle2, Eye, HelpCircle, RefreshCw, Sparkles } from 'lucide-react';
import type { FundamentalMetricItem, FundamentalsResponse, Language } from '../types/idx';
import type { TranslationDict } from '../i18n/translations';
import { getLocalizedApiError, isAbortError, postJson } from '../utils/api';
import { SourceLinks } from './SourceLinks';
import { SourceModeBadge } from './SourceModeBadge';

interface FundamentalsTabProps {
  ticker: string;
  language: Language;
  t: TranslationDict;
  onAskCoach: (topicPrompt: string) => void;
}

const METRIC_COACH_MAP: Record<string, string> = {
  market_cap: 'Market Cap (Kapitalisasi Pasar)',
  pe_ratio: 'P/E Ratio & P/BV (Price to Book Value)',
  pbv: 'P/E Ratio & P/BV (Price to Book Value)',
  roe: 'ROE & DER (Debt-to-Equity Ratio)',
  der: 'ROE & DER (Debt-to-Equity Ratio)',
  dividend_yield: 'Dividend Yield & Ex-Dividend Date on IDX',
  revenue_growth: 'Revenue Growth & YoY Comparison',
  net_profit_trend: 'Net Profit Growth & Earnings Trend',
};

export function FundamentalsTab({
  ticker,
  language,
  t,
  onAskCoach,
}: FundamentalsTabProps) {
  const [data, setData] = useState<FundamentalsResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    abortRef.current?.abort();
    setData(null);
    setError(null);
    setLoading(false);
    return () => {
      abortRef.current?.abort();
    };
  }, [ticker, language]);

  const fetchFundamentals = async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);
    try {
      const res = await postJson<FundamentalsResponse>(
        '/api/fundamentals',
        { ticker, language },
        { signal: controller.signal }
      );
      if (controller.signal.aborted) return;
      setData(res);
    } catch (err) {
      if (isAbortError(err)) return;
      setError(getLocalizedApiError(err, t));
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  };

  const assessmentStyle = (a: FundamentalMetricItem['assessment']) => {
    switch (a) {
      case 'strong':
        return { text: 'text-emerald-400', label: t.fundAssessment.strong };
      case 'moderate':
        return { text: 'text-sky-400', label: t.fundAssessment.moderate };
      case 'caution':
        return { text: 'text-amber-300', label: t.fundAssessment.caution };
      default:
        return { text: 'text-slate-500', label: t.fundAssessment.unverified };
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-lg font-semibold text-white">
              {t.fundTitle} — <span className="font-mono text-emerald-400">{ticker}.JK</span>
            </h1>
            {data && <SourceModeBadge mode={data.sourceMode} t={t} />}
          </div>
          <p className="text-xs text-slate-400 mt-0.5">{t.fundSubtitle}</p>
        </div>

        <button
          type="button"
          onClick={() => void fetchFundamentals()}
          disabled={loading}
          className="h-9 px-4 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-[#0B0E14] text-xs font-semibold inline-flex items-center gap-2 transition-colors self-start sm:self-auto whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>{t.fundFetchBtn}</span>
        </button>
      </div>

      {/* Loading Skeleton */}
      {loading && (
        <div className="space-y-4" aria-live="polite">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Sparkles className="w-4 h-4 text-emerald-400" aria-hidden="true" />
            <span>{t.fundLoading}</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="rounded-xl bg-[#121721] border border-white/[0.08] p-4 animate-pulse space-y-2.5">
                <div className="h-3 w-1/2 bg-white/[0.08] rounded" />
                <div className="h-6 w-2/3 bg-white/[0.1] rounded" />
                <div className="h-3 w-full bg-white/[0.05] rounded" />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Error State */}
      {!loading && error && (
        <div className="rounded-xl bg-rose-950/35 border border-rose-500/30 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4" role="alert">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <div className="text-sm font-semibold text-rose-100">{t.errorTitle}</div>
              <p className="text-xs text-rose-200/90 mt-1">{error}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void fetchFundamentals()}
            className="h-9 px-4 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-xs font-medium text-rose-100 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t.retryBtn}
          </button>
        </div>
      )}

      {/* Empty State */}
      {!loading && !error && !data && (
        <div className="rounded-xl bg-[#121721] border border-dashed border-white/[0.1] py-16 px-6 text-center">
          <BarChart3 className="w-9 h-9 text-slate-500 mx-auto mb-3" aria-hidden="true" />
          <h2 className="font-display text-base font-semibold text-white">{t.fundEmptyTitle}</h2>
          <p className="text-sm text-slate-400 mt-1.5 max-w-md mx-auto leading-relaxed">
            {t.fundEmptyDesc}
          </p>
        </div>
      )}

      {/* Populated View */}
      {!loading && data && (
        <div className="space-y-5">
          {/* Overview + Sector Lens */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 rounded-xl bg-[#121721] border border-white/[0.08] p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-display text-base font-semibold text-white">
                  {data.companyName}
                </h2>
                <span className="text-xs text-slate-400">
                  {data.sector} · {ticker}.JK
                </span>
              </div>
              <p className="text-sm text-slate-300 mt-2.5 leading-relaxed">{data.overview}</p>
            </div>

            <div className="lg:col-span-5 rounded-xl bg-[#121721] border border-white/[0.08] p-5">
              <h2 className="font-display text-sm font-semibold text-sky-300 flex items-center gap-1.5">
                <Eye className="w-4 h-4" aria-hidden="true" />
                <span>{t.fundSectorLens}</span>
              </h2>
              <p className="text-xs text-slate-300 mt-2 leading-relaxed">{data.sectorLens}</p>
            </div>
          </div>

          {/* 8 Structured Metric Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {data.metrics.map((m) => {
              const st = assessmentStyle(m.verified ? m.assessment : 'unverified');
              const coachPrompt = METRIC_COACH_MAP[m.key] ?? m.label;
              return (
                <div
                  key={m.key}
                  className="rounded-xl bg-[#121721] border border-white/[0.08] p-4 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-medium text-slate-400">{m.label}</span>
                      <button
                        type="button"
                        onClick={() => onAskCoach(coachPrompt)}
                        aria-label={`${t.askCoachShort} ${m.label}`}
                        className="text-sky-400 hover:text-sky-300 transition-colors cursor-pointer"
                      >
                        <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                    <div className={`font-mono tabular-nums text-xl font-semibold mt-1.5 ${m.verified ? 'text-white' : 'text-slate-500 text-base'}`}>
                      {m.verified ? m.value : t.fundNotVerified}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] font-medium">
                      <span className={st.text}>{st.label}</span>
                      {m.asOf && (
                        <>
                          <span aria-hidden="true" className="text-slate-600">·</span>
                          <span className="text-slate-500 font-mono">
                            {t.fundFetchedOnPrefix} {m.asOf}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="pt-2.5 border-t border-white/[0.06] text-[11px] text-slate-400 truncate">
                    {m.sourceName || t.fundNotVerified}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Detailed Beginner Tutor Table */}
          <div className="rounded-xl bg-[#121721] border border-white/[0.08] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-white/[0.06]">
              <h2 className="font-display text-base font-semibold text-white">
                {t.fundMetricsTableTitle}
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[680px]">
                <thead>
                  <tr className="border-b border-white/[0.06] text-xs font-medium text-slate-400 bg-white/[0.02]">
                    <th className="py-3 px-5">{t.fundColMetric}</th>
                    <th className="py-3 px-4 text-right">{t.fundColValue}</th>
                    <th className="py-3 px-4">{t.fundColAsOf}</th>
                    <th className="py-3 px-4">{t.fundColSource}</th>
                    <th className="py-3 px-5">{t.fundColTutor}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] text-xs">
                  {data.metrics.map((m) => (
                    <tr key={m.key} className="hover:bg-white/[0.02] transition-colors">
                      <td className="py-3.5 px-5 font-medium text-slate-100 whitespace-nowrap">
                        {m.label}
                      </td>
                      <td className={`py-3.5 px-4 text-right font-mono tabular-nums whitespace-nowrap ${m.verified ? 'text-white font-semibold' : 'text-slate-500'}`}>
                        {m.verified ? m.value : t.fundNotVerified}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-slate-400 whitespace-nowrap">
                        {m.asOf ? `${t.fundFetchedOnPrefix} ${m.asOf}` : '—'}
                      </td>
                      <td className="py-3.5 px-4 text-slate-400 whitespace-nowrap">
                        {m.sourceName || '—'}
                      </td>
                      <td className="py-3.5 px-5 text-slate-300 leading-relaxed max-w-md">
                        {m.tutorNote}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Red Flags & Watchlist */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="rounded-xl bg-[#121721] border border-white/[0.08] p-5">
              <h2 className="font-display text-sm font-semibold text-rose-300 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                <span>{t.fundRedFlags}</span>
              </h2>
              {data.redFlags.length === 0 ? (
                <p className="text-xs text-slate-400 mt-3">{t.fundNoRedFlags}</p>
              ) : (
                <ul className="mt-3 space-y-2 text-xs text-slate-300 list-disc list-inside leading-relaxed">
                  {data.redFlags.map((flag, idx) => (
                    <li key={idx}>{flag}</li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-xl bg-[#121721] border border-white/[0.08] p-5">
              <h2 className="font-display text-sm font-semibold text-emerald-300 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                <span>{t.fundWatchlist}</span>
              </h2>
              <ul className="mt-3 space-y-2 text-xs text-slate-300 list-disc list-inside leading-relaxed">
                {data.watchlistPoints.map((pt, idx) => (
                  <li key={idx}>{pt}</li>
                ))}
              </ul>
            </div>
          </div>

          {/* Sources */}
          <div className="rounded-xl bg-[#121721] border border-white/[0.08] px-5 py-3.5">
            <SourceLinks
              sources={data.sources}
              label={t.sourcesLabel}
              emptyLabel={t.noSources}
            />
          </div>
        </div>
      )}
    </div>
  );
}
