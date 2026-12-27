import { useEffect, useRef, useState } from 'react';
import { AlertCircle, Calendar, HelpCircle, Newspaper, RefreshCw, Sparkles, TrendingUp } from 'lucide-react';
import type { ChartIntelResponse, Language } from '../types/idx';
import type { TranslationDict } from '../i18n/translations';
import { getLocalizedApiError, isAbortError, postJson } from '../utils/api';
import { SourceLinks } from './SourceLinks';
import { SourceModeBadge } from './SourceModeBadge';

interface ChartIntelPanelProps {
  ticker: string;
  language: Language;
  t: TranslationDict;
  onAskCoach: (topicPrompt: string) => void;
}

export function ChartIntelPanel({
  ticker,
  language,
  t,
  onAskCoach,
}: ChartIntelPanelProps) {
  const [data, setData] = useState<ChartIntelResponse | null>(null);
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

  const fetchIntel = async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);
    try {
      const res = await postJson<ChartIntelResponse>(
        '/api/chart-intel',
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

  return (
    <aside className="rounded-xl bg-[#121721] border border-white/[0.08] p-4 sm:p-5 flex flex-col">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5">
            <h2 className="font-display text-base font-semibold text-white">
              {t.intelTitle}
            </h2>
            {data && <SourceModeBadge mode={data.sourceMode} t={t} />}
          </div>
          <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
            {t.intelSubtitle}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void fetchIntel()}
          disabled={loading}
          className="h-9 px-3.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-[#0B0E14] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>{t.intelRefreshBtn}</span>
        </button>
      </div>

      {/* Quick Coach Shortcuts */}
      <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 mt-3 pt-3 border-t border-white/[0.06] text-xs">
        <span className="text-slate-500">{t.askCoachShort}:</span>
        {[
          { label: t.topicRsi, prompt: t.topicRsi },
          { label: t.topicMa, prompt: t.topicMa },
          { label: t.topicForeignFlow, prompt: t.topicForeignFlow },
          { label: t.topicBandarmology, prompt: t.topicBandarmology },
        ].map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={() => onAskCoach(item.prompt)}
            className="inline-flex items-center gap-1 text-sky-400 hover:text-sky-300 transition-colors cursor-pointer"
          >
            <HelpCircle className="w-3 h-3" aria-hidden="true" />
            <span>{item.label}</span>
          </button>
        ))}
      </div>

      {/* Body */}
      <div className="mt-4 space-y-4">
        {loading && (
          <div className="space-y-3" aria-live="polite">
            <div className="text-xs text-slate-400 flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
              <span>{t.intelLoading}</span>
            </div>
            {[1, 2].map((i) => (
              <div key={i} className="p-3 rounded-lg bg-white/[0.03] animate-pulse space-y-2">
                <div className="h-3.5 w-3/4 bg-white/[0.08] rounded" />
                <div className="h-3 w-full bg-white/[0.05] rounded" />
              </div>
            ))}
          </div>
        )}

        {!loading && error && (
          <div className="p-3.5 rounded-lg bg-rose-950/40 border border-rose-500/30 text-xs text-rose-200 space-y-2.5" role="alert">
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" aria-hidden="true" />
              <div>
                <div className="font-semibold text-rose-100">{t.errorTitle}</div>
                <p className="mt-0.5 text-rose-200/90">{error}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void fetchIntel()}
              className="px-3 py-1.5 rounded-md bg-rose-500/20 hover:bg-rose-500/30 text-rose-100 font-medium transition-colors cursor-pointer"
            >
              {t.retryBtn}
            </button>
          </div>
        )}

        {!loading && !error && !data && (
          <div className="py-8 px-5 text-center rounded-lg border border-dashed border-white/[0.1]">
            <Newspaper className="w-7 h-7 text-slate-500 mx-auto mb-2.5" aria-hidden="true" />
            <h3 className="text-sm font-medium text-slate-200">{t.intelEmptyTitle}</h3>
            <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto leading-relaxed">
              {t.intelEmptyDesc}
            </p>
          </div>
        )}

        {!loading && data && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <p className="text-sm text-slate-200 leading-relaxed">{data.summary}</p>
              <p className="text-xs text-amber-300/90 pt-1">
                <span className="font-semibold">{t.intelLastQuotedLabel}:</span>{' '}
                {data.lastQuotedNote}
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-3 border-t border-white/[0.06]">
              {/* Headlines */}
              <div className="lg:col-span-7">
                <h3 className="text-xs font-semibold text-slate-300 mb-2 flex items-center gap-1.5">
                  <Newspaper className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                  <span>{t.intelHeadlines}</span>
                </h3>
                <ul className="divide-y divide-white/[0.06]">
                  {data.headlines.map((item, idx) => (
                    <li key={`${item.title}-${idx}`} className="py-2.5 first:pt-0 last:pb-0">
                      <div className="text-xs font-medium text-slate-100 leading-snug">
                        {item.title}
                      </div>
                      <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                        {item.summary}
                      </p>
                      <div className="text-[11px] font-mono text-slate-500 mt-1">
                        {item.date} · {t.intelCategories[item.category] ?? item.category}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Support/Resistance & Catalysts */}
              <div className="lg:col-span-5 space-y-4">
                <div>
                  <h3 className="text-xs font-semibold text-slate-300 mb-2 flex items-center gap-1.5">
                    <TrendingUp className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                    <span>{t.intelSupportResistance}</span>
                  </h3>
                  <div className="grid grid-cols-2 gap-3 text-xs font-mono tabular-nums">
                    <div>
                      <div className="text-[11px] text-slate-400 font-sans mb-1">{t.intelSupport}</div>
                      <div className="text-emerald-300 space-y-0.5">
                        {data.supportResistance.supportLevels.map((lvl, i) => (
                          <div key={i}>{lvl}</div>
                        ))}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-400 font-sans mb-1">{t.intelResistance}</div>
                      <div className="text-rose-300 space-y-0.5">
                        {data.supportResistance.resistanceLevels.map((lvl, i) => (
                          <div key={i}>{lvl}</div>
                        ))}
                      </div>
                    </div>
                  </div>
                  <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                    {data.supportResistance.context}
                  </p>
                </div>

                {data.catalysts.length > 0 && (
                  <div className="pt-3 border-t border-white/[0.06]">
                    <h3 className="text-xs font-semibold text-slate-300 mb-1.5">
                      {t.intelCatalysts}
                    </h3>
                    <ul className="space-y-1 text-xs text-slate-300 list-disc list-inside">
                      {data.catalysts.map((c, i) => (
                        <li key={i} className="leading-relaxed">{c}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {data.upcomingCorporateActions.length > 0 && (
                  <div className="pt-3 border-t border-white/[0.06]">
                    <h3 className="text-xs font-semibold text-slate-300 mb-1.5 flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
                      <span>{t.intelCorpActions}</span>
                    </h3>
                    <ul className="space-y-1 text-xs text-slate-300 list-disc list-inside">
                      {data.upcomingCorporateActions.map((c, i) => (
                        <li key={i} className="leading-relaxed">{c}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>

            <SourceLinks
              sources={data.sources}
              label={t.sourcesLabel}
              emptyLabel={t.noSources}
            />
          </div>
        )}
      </div>
    </aside>
  );
}
