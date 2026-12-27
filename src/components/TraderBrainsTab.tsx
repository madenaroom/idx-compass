import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDownRight,
  ArrowUpRight,
  Brain,
  Minus,
  RefreshCw,
  Send,
  Sparkles,
  Square,
} from 'lucide-react';
import type {
  AnswerMode,
  BrainAnalysis,
  BrainId,
  ConsensusSummary,
  ExperienceLevel,
  Language,
  StanceType,
} from '../types/idx';
import type { TranslationDict } from '../i18n/translations';
import { BRAIN_META } from '../data/coachContent';
import { getLocalizedApiError, isAbortError, postJson } from '../utils/api';
import { tallyBrainStances } from '../utils/idxMath';
import { SourceLinks } from './SourceLinks';
import { SourceModeBadge } from './SourceModeBadge';

const ANSWER_MODE_STORAGE_KEY = 'idx_compass_answer_mode_v1';

interface TraderBrainsTabProps {
  ticker: string;
  language: Language;
  experienceLevel: ExperienceLevel;
  t: TranslationDict;
}

interface BrainSlotState {
  loading: boolean;
  data: BrainAnalysis | null;
  error: string | null;
}

interface CachedRun {
  slots: Record<BrainId, BrainSlotState>;
  consensus: ConsensusSummary | null;
}

function createEmptySlots(): Record<BrainId, BrainSlotState> {
  return {
    brain_a: { loading: false, data: null, error: null },
    brain_b: { loading: false, data: null, error: null },
    brain_c: { loading: false, data: null, error: null },
  };
}

function loadAnswerMode(fallback: AnswerMode): AnswerMode {
  try {
    const saved = window.localStorage.getItem(ANSWER_MODE_STORAGE_KEY);
    if (saved === 'simple' || saved === 'detailed') return saved;
  } catch {
    // Ignore storage error
  }
  return fallback;
}

function StanceLabel({ stance, label }: { stance: StanceType; label: string }) {
  if (stance === 'bullish') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-300 whitespace-nowrap shrink-0">
        <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{label}</span>
      </span>
    );
  }
  if (stance === 'bearish') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-300 whitespace-nowrap shrink-0">
        <ArrowDownRight className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{label}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-300 whitespace-nowrap shrink-0">
      <Minus className="w-3.5 h-3.5" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export function TraderBrainsTab({
  ticker,
  language,
  experienceLevel,
  t,
}: TraderBrainsTabProps) {
  const [question, setQuestion] = useState('');
  const [lastMode, setLastMode] = useState<'briefing' | 'qa'>('briefing');
  const [lastQuestion, setLastQuestion] = useState('');
  const [answerMode, setAnswerMode] = useState<AnswerMode>(() =>
    loadAnswerMode(experienceLevel === 'beginner' ? 'simple' : 'detailed')
  );
  const [slots, setSlots] = useState<Record<BrainId, BrainSlotState>>(() => createEmptySlots());
  const [consensus, setConsensus] = useState<ConsensusSummary | null>(null);
  const [consensusLoading, setConsensusLoading] = useState(false);
  const [consensusError, setConsensusError] = useState<string | null>(null);
  const [hasRun, setHasRun] = useState(false);
  const [fromCache, setFromCache] = useState(false);

  const slotsRef = useRef<Record<BrainId, BrainSlotState>>(slots);
  slotsRef.current = slots;

  const runIdRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const cacheRef = useRef<Map<string, CachedRun>>(new Map());

  // Sync default answer mode when experience level switches
  useEffect(() => {
    const nextDefault: AnswerMode = experienceLevel === 'beginner' ? 'simple' : 'detailed';
    setAnswerMode(nextDefault);
  }, [experienceLevel]);

  useEffect(() => {
    try {
      window.localStorage.setItem(ANSWER_MODE_STORAGE_KEY, answerMode);
    } catch {
      // Ignore storage error
    }
  }, [answerMode]);

  // Cancel active run and reset view on ticker/language switch
  useEffect(() => {
    abortRef.current?.abort();
    runIdRef.current += 1;
    setSlots(createEmptySlots());
    setConsensus(null);
    setConsensusError(null);
    setConsensusLoading(false);
    setHasRun(false);
    setFromCache(false);
    return () => {
      abortRef.current?.abort();
    };
  }, [ticker, language]);

  const completedBrains = useMemo(() => {
    return BRAIN_META.map((m) => slots[m.id].data).filter(Boolean) as BrainAnalysis[];
  }, [slots]);

  const stanceTally = useMemo(() => {
    return tallyBrainStances(completedBrains.map((b) => b.stance));
  }, [completedBrains]);

  const fetchConsensus = async (
    results: BrainAnalysis[],
    currentRunId: number,
    signal: AbortSignal
  ) => {
    if (results.length < 2) return null;
    setConsensusLoading(true);
    setConsensusError(null);
    try {
      const summary = await postJson<ConsensusSummary>(
        '/api/brains/consensus',
        {
          ticker,
          language,
          summaries: results.map((r) => ({
            brainName: r.brainName,
            stance: r.stance,
            headline: r.headline,
            thesis: r.thesis,
            dataToChangeMind: r.dataToChangeMind,
          })),
        },
        { signal }
      );
      if (runIdRef.current === currentRunId && !signal.aborted) {
        setConsensus(summary);
      }
      return summary;
    } catch (err) {
      if (isAbortError(err)) return null;
      if (runIdRef.current === currentRunId) {
        setConsensusError(t.brainsConsensusError);
      }
      return null;
    } finally {
      if (runIdRef.current === currentRunId && !signal.aborted) {
        setConsensusLoading(false);
      }
    }
  };

  const runBrainCall = async (
    brainId: BrainId,
    mode: 'briefing' | 'qa',
    q: string,
    currentRunId: number,
    signal: AbortSignal
  ): Promise<BrainAnalysis | null> => {
    setSlots((prev) => ({
      ...prev,
      [brainId]: { loading: true, data: null, error: null },
    }));

    try {
      const res = await postJson<BrainAnalysis>(
        '/api/brains/analyze',
        {
          ticker,
          language,
          brainId,
          mode,
          question: q,
        },
        { signal }
      );
      if (runIdRef.current === currentRunId && !signal.aborted) {
        setSlots((prev) => ({
          ...prev,
          [brainId]: { loading: false, data: res, error: null },
        }));
      }
      return res;
    } catch (err) {
      if (isAbortError(err)) {
        if (runIdRef.current === currentRunId) {
          setSlots((prev) => ({
            ...prev,
            [brainId]: { loading: false, data: null, error: null },
          }));
        }
        return null;
      }
      if (runIdRef.current === currentRunId) {
        setSlots((prev) => ({
          ...prev,
          [brainId]: { loading: false, data: null, error: getLocalizedApiError(err, t) },
        }));
      }
      return null;
    }
  };

  const runAllBrains = async (mode: 'briefing' | 'qa', q: string) => {
    const cacheKey = `${ticker}|${language}|${mode}|${q.trim().toLowerCase()}`;
    const cached = cacheRef.current.get(cacheKey);
    if (cached) {
      setHasRun(true);
      setLastMode(mode);
      setLastQuestion(q);
      setSlots(cached.slots);
      setConsensus(cached.consensus);
      setConsensusError(null);
      setFromCache(true);
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    const currentRunId = ++runIdRef.current;
    setHasRun(true);
    setFromCache(false);
    setLastMode(mode);
    setLastQuestion(q);
    setConsensus(null);
    setConsensusError(null);

    // Run sequentially so low-RAM setups stay responsive
    const results: Array<BrainAnalysis | null> = [];
    for (const brain of BRAIN_META) {
      if (controller.signal.aborted || runIdRef.current !== currentRunId) break;
      const settled = await Promise.allSettled([
        runBrainCall(brain.id, mode, q, currentRunId, controller.signal),
      ]);
      for (const s of settled) {
        results.push(s.status === 'fulfilled' ? s.value : null);
      }
    }

    const valid = results.filter(Boolean) as BrainAnalysis[];
    if (runIdRef.current === currentRunId && !controller.signal.aborted) {
      let summary: ConsensusSummary | null = null;
      if (valid.length >= 2) {
        summary = await fetchConsensus(valid, currentRunId, controller.signal);
      }
      if (valid.length === BRAIN_META.length) {
        cacheRef.current.set(cacheKey, {
          slots: { ...slotsRef.current },
          consensus: summary,
        });
      }
    }
  };

  const handleCancel = () => {
    abortRef.current?.abort();
    runIdRef.current += 1;
    setSlots((prev) => {
      const next = { ...prev };
      for (const m of BRAIN_META) {
        if (next[m.id].loading) {
          next[m.id] = { ...next[m.id], loading: false };
        }
      }
      return next;
    });
    setConsensusLoading(false);
  };

  const handleBriefing = () => {
    void runAllBrains('briefing', '');
  };

  const handleQaSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = question.trim();
    if (!cleaned) return;
    void runAllBrains('qa', cleaned);
  };

  const handleRetrySingle = async (brainId: BrainId) => {
    const controller = new AbortController();
    abortRef.current = controller;
    const currentRunId = runIdRef.current;
    const res = await runBrainCall(brainId, lastMode, lastQuestion, currentRunId, controller.signal);
    if (res && runIdRef.current === currentRunId && !controller.signal.aborted) {
      // Read latest slotsRef instead of stale closure
      const merged = BRAIN_META.map((m) =>
        m.id === brainId ? res : slotsRef.current[m.id].data
      ).filter(Boolean) as BrainAnalysis[];
      if (merged.length >= 2) {
        await fetchConsensus(merged, currentRunId, controller.signal);
      }
    }
  };

  const handleRetryConsensus = () => {
    if (completedBrains.length < 2) return;
    const controller = new AbortController();
    abortRef.current = controller;
    void fetchConsensus(completedBrains, runIdRef.current, controller.signal);
  };

  const anyLoading = BRAIN_META.some((b) => slots[b.id].loading) || consensusLoading;

  return (
    <div className="space-y-5">
      {/* Header & Controls */}
      <div className="rounded-xl bg-[#121721] border border-white/[0.08] p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div>
            <h1 className="font-display text-lg font-semibold text-white flex items-center gap-2">
              <Brain className="w-5 h-5 text-emerald-400" aria-hidden="true" />
              <span>
                {t.brainsTitle} — <span className="font-mono text-emerald-400">{ticker}.JK</span>
              </span>
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">{t.brainsSubtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Simple / Detailed Toggle */}
            <div
              role="group"
              aria-label={t.brainsModeLabel}
              className="inline-flex items-center p-0.5 rounded-lg bg-[#0B0E14] border border-white/[0.09]"
            >
              <button
                type="button"
                aria-pressed={answerMode === 'simple'}
                onClick={() => setAnswerMode('simple')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  answerMode === 'simple'
                    ? 'bg-white/[0.12] text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {t.brainsModeSimple}
              </button>
              <button
                type="button"
                aria-pressed={answerMode === 'detailed'}
                onClick={() => setAnswerMode('detailed')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  answerMode === 'detailed'
                    ? 'bg-white/[0.12] text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {t.brainsModeDetailed}
              </button>
            </div>

            {anyLoading ? (
              <button
                type="button"
                onClick={handleCancel}
                className="h-9 px-3.5 rounded-lg bg-rose-500/15 border border-rose-500/35 text-rose-200 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-rose-500/25 transition-colors cursor-pointer"
              >
                <Square className="w-3 h-3 fill-rose-300" aria-hidden="true" />
                <span>{t.brainsCancelBtn}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleBriefing}
                className="h-9 px-4 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#0B0E14] text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.brainsBriefingBtn}</span>
              </button>
            )}
          </div>
        </div>

        {/* Q&A Input */}
        <form onSubmit={handleQaSubmit} className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="brains-qa-input" className="block text-xs font-medium text-slate-300">
              {t.brainsQaLabel}
            </label>
            {fromCache && (
              <span className="text-[11px] text-slate-500">{t.brainsCacheNote}</span>
            )}
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              id="brains-qa-input"
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder={t.brainsQaPlaceholder.replaceAll('BBCA', ticker)}
              className="flex-1 h-10 px-3.5 rounded-lg bg-[#0B0E14] border border-white/[0.1] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500/60"
            />
            <button
              type="submit"
              disabled={anyLoading || !question.trim()}
              className="h-10 px-4 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-[#0B0E14] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.brainsQaSubmit}</span>
            </button>
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 pt-0.5 text-xs">
            {t.brainsSamplePrompts.map((template, idx) => {
              const prompt = template.replaceAll('{ticker}', ticker);
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setQuestion(prompt)}
                  className="text-slate-400 hover:text-sky-300 underline-offset-2 hover:underline text-left transition-colors cursor-pointer"
                >
                  {prompt}
                </button>
              );
            })}
          </div>
        </form>
      </div>

      {/* Consensus & Disagreement Summary */}
      {hasRun && (
        <section className="rounded-xl bg-[#121721] border border-white/[0.08] p-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-white/[0.06]">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="font-display text-sm font-semibold text-white">
                {t.brainsConsensusTitle}
              </h2>
              {consensus && <SourceModeBadge mode={consensus.sourceMode} t={t} />}
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono tabular-nums">
              <span className="text-emerald-300">
                {t.brainsTallyBullish}: <strong>{stanceTally.bullish}</strong>
              </span>
              <span className="text-amber-300">
                {t.brainsTallyNeutral}: <strong>{stanceTally.neutral}</strong>
              </span>
              <span className="text-rose-300">
                {t.brainsTallyBearish}: <strong>{stanceTally.bearish}</strong>
              </span>
            </div>
          </div>

          {consensusLoading && (
            <p className="text-xs text-slate-400 mt-3">{t.brainsConsensusLoading}</p>
          )}

          {!consensusLoading && consensusError && (
            <div className="mt-3 flex items-center justify-between gap-3 text-xs text-rose-200 bg-rose-950/30 border border-rose-500/25 rounded-lg px-3.5 py-2.5">
              <span>{consensusError}</span>
              <button
                type="button"
                onClick={handleRetryConsensus}
                className="text-rose-100 underline hover:text-white cursor-pointer shrink-0"
              >
                {t.retryBtn}
              </button>
            </div>
          )}

          {!consensusLoading && consensus && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mt-4 text-xs">
              <div>
                <h3 className="font-semibold text-emerald-300 mb-1.5">{t.brainsAgreements}</h3>
                <ul className="space-y-1.5 text-slate-300 list-disc list-inside leading-relaxed">
                  {consensus.agreements.map((a, i) => (
                    <li key={i}>{a}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="font-semibold text-amber-300 mb-1.5">{t.brainsClashes}</h3>
                <ul className="space-y-1.5 text-slate-300 list-disc list-inside leading-relaxed">
                  {consensus.clashes.map((c, i) => (
                    <li key={i}>{c}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="font-semibold text-sky-300 mb-1.5">{t.brainsPivotalData}</h3>
                <p className="text-slate-200 leading-relaxed">{consensus.pivotalDataPoint}</p>
                <p className="text-slate-400 mt-2 leading-relaxed">{consensus.overallTone}</p>
              </div>
            </div>
          )}
        </section>
      )}

      {!hasRun && (
        <div className="text-center py-4">
          <h2 className="font-display text-base font-semibold text-white">
            {t.brainsEmptyTitle}
          </h2>
          <p className="text-xs text-slate-400 mt-1 max-w-2xl mx-auto leading-relaxed">
            {t.brainsEmptyDesc}
          </p>
        </div>
      )}

      {/* 3 Neutral Brains Cards Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {BRAIN_META.map((meta) => {
          const state = slots[meta.id];
          const title = t.brainTitles[meta.id];
          const subtitle = t.brainSubtitles[meta.id];
          const focus = t.brainFocus[meta.id];

          return (
            <article
              key={meta.id}
              data-testid={`brain-card-${meta.id}`}
              className="rounded-xl bg-[#121721] border border-white/[0.08] p-5 flex flex-col justify-between"
            >
              <div>
                {/* Card Header */}
                <div className="flex items-start justify-between gap-3 pb-3 border-b border-white/[0.06]">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-lg border font-mono text-sm font-semibold flex items-center justify-center shrink-0 ${meta.accentClass}`}
                      aria-hidden="true"
                    >
                      {meta.badge}
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-display text-sm font-semibold text-white truncate">
                        {title}
                      </h3>
                      <p className="text-xs text-slate-400 truncate">{subtitle}</p>
                    </div>
                  </div>
                </div>

                {/* Stance + Source Mode Row */}
                {state.data && (
                  <div className="flex items-center justify-between gap-2 pt-3">
                    <StanceLabel
                      stance={state.data.stance}
                      label={t.brainsStance[state.data.stance] || state.data.stanceLabel}
                    />
                    <SourceModeBadge mode={state.data.sourceMode} t={t} />
                  </div>
                )}

                {/* Idle State */}
                {!state.loading && !state.error && !state.data && (
                  <div className="py-5">
                    <p className="text-xs text-slate-400 leading-relaxed">{focus}</p>
                  </div>
                )}

                {/* Loading State */}
                {state.loading && (
                  <div className="py-4 space-y-3" aria-live="polite">
                    <div className="text-xs text-slate-400 flex items-center gap-2">
                      <RefreshCw className="w-3.5 h-3.5 animate-spin text-emerald-400" aria-hidden="true" />
                      <span>{t.brainsCardLoading}</span>
                    </div>
                    <div className="space-y-2 animate-pulse">
                      <div className="h-4 w-5/6 bg-white/[0.08] rounded" />
                      <div className="h-3 w-full bg-white/[0.05] rounded" />
                      <div className="h-3 w-2/3 bg-white/[0.05] rounded" />
                    </div>
                  </div>
                )}

                {/* Error State */}
                {!state.loading && state.error && (
                  <div className="mt-4 p-3.5 rounded-lg bg-rose-950/35 border border-rose-500/30 text-xs text-rose-200 space-y-2.5" role="alert">
                    <div className="flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" aria-hidden="true" />
                      <span>{state.error}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleRetrySingle(meta.id)}
                      className="px-3 py-1.5 rounded-md bg-rose-500/20 hover:bg-rose-500/30 text-rose-100 font-medium cursor-pointer"
                    >
                      {t.brainsRetryCard}
                    </button>
                  </div>
                )}

                {/* Populated Output (Simple vs Detailed) */}
                {!state.loading && state.data && (
                  <div className="mt-3 space-y-3 text-xs">
                    <div>
                      <h4 className="text-sm font-semibold text-slate-100 leading-snug">
                        {state.data.headline}
                      </h4>
                      <p className="text-slate-300 mt-1.5 leading-relaxed">
                        {state.data.thesis}
                      </p>
                    </div>

                    {answerMode === 'simple' ? (
                      <div className="pt-2.5 border-t border-white/[0.06] space-y-2">
                        <div>
                          <span className="font-semibold text-amber-300">{t.brainsInvalidation}: </span>
                          <span className="text-slate-300">{state.data.invalidationTrigger}</span>
                        </div>
                        <div>
                          <span className="font-semibold text-rose-300">{t.brainsRiskWarning}: </span>
                          <span className="text-slate-400">{state.data.riskWarning}</span>
                        </div>
                      </div>
                    ) : (
                      <>
                        {state.data.keyMetricsCited.length > 0 && (
                          <div>
                            <div className="text-[11px] font-medium text-slate-400 mb-1">
                              {t.brainsKeyMetrics}
                            </div>
                            <p className="font-mono text-[11px] text-slate-200 leading-relaxed">
                              {state.data.keyMetricsCited.join(' · ')}
                            </p>
                          </div>
                        )}

                        <div className="grid grid-cols-1 gap-3 pt-2 border-t border-white/[0.06]">
                          <div>
                            <div className="font-semibold text-emerald-300 mb-1">
                              {t.brainsBullPoints}
                            </div>
                            <ul className="space-y-1 text-slate-300 list-disc list-inside leading-relaxed">
                              {state.data.bullPoints.map((pt, i) => (
                                <li key={i}>{pt}</li>
                              ))}
                            </ul>
                          </div>
                          <div>
                            <div className="font-semibold text-rose-300 mb-1">
                              {t.brainsBearPoints}
                            </div>
                            <ul className="space-y-1 text-slate-300 list-disc list-inside leading-relaxed">
                              {state.data.bearPoints.map((pt, i) => (
                                <li key={i}>{pt}</li>
                              ))}
                            </ul>
                          </div>
                        </div>

                        <div className="pt-2.5 border-t border-white/[0.06] space-y-2">
                          <div>
                            <span className="font-semibold text-slate-200">{t.brainsEntryCond}: </span>
                            <span className="text-slate-300">{state.data.entryCondition}</span>
                          </div>
                          <div>
                            <span className="font-semibold text-amber-300">{t.brainsInvalidation}: </span>
                            <span className="text-slate-300">{state.data.invalidationTrigger}</span>
                          </div>
                          <div>
                            <span className="font-semibold text-rose-300">{t.brainsRiskWarning}: </span>
                            <span className="text-slate-400">{state.data.riskWarning}</span>
                          </div>
                          <div>
                            <span className="font-semibold text-sky-300">{t.brainsChangeMind}: </span>
                            <span className="text-slate-300">{state.data.dataToChangeMind}</span>
                          </div>
                        </div>

                        <SourceLinks sources={state.data.sources} label={t.sourcesLabel} />
                      </>
                    )}
                  </div>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
