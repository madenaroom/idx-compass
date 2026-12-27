import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  CheckSquare,
  ClipboardCheck,
  Download,
  GraduationCap,
  NotebookText,
  RefreshCw,
  Square,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  CoachGradeResponse,
  CoachLessonResponse,
  ExperienceLevel,
  JournalEntry,
  Language,
  MistakeTag,
  TradeOutcome,
} from '../types/idx';
import { formatTemplate, type TranslationDict } from '../i18n/translations';
import { CHECKLIST_ITEM_IDS, COACH_TOPICS, MISTAKE_TAGS } from '../data/coachContent';
import { getLocalizedApiError, isAbortError, postJson } from '../utils/api';
import { computeJournalAnalytics } from '../utils/idxMath';
import {
  generateId,
  loadBooleanRecord,
  loadJournalEntries,
  sanitizeJournalEntries,
} from '../utils/storage';
import { SourceLinks } from './SourceLinks';
import { SourceModeBadge } from './SourceModeBadge';

const CHECKLIST_STORAGE_KEY = 'idx_compass_checklist_v1';
const JOURNAL_STORAGE_KEY = 'idx_compass_journal_v1';

type DrawerSubTab = 'lesson' | 'checklist' | 'journal';

interface CoachDrawerProps {
  open: boolean;
  onClose: () => void;
  ticker: string;
  language: Language;
  experienceLevel: ExperienceLevel;
  t: TranslationDict;
  requestedTopic: string | null;
  onClearRequestedTopic: () => void;
}

export function CoachDrawer({
  open,
  onClose,
  ticker,
  language,
  experienceLevel,
  t,
  requestedTopic,
  onClearRequestedTopic,
}: CoachDrawerProps) {
  const [subTab, setSubTab] = useState<DrawerSubTab>('lesson');

  const [activeTopic, setActiveTopic] = useState<string>('');
  const [customQ, setCustomQ] = useState('');
  const [lesson, setLesson] = useState<CoachLessonResponse | null>(null);
  const [lessonLoading, setLessonLoading] = useState(false);
  const [lessonError, setLessonError] = useState<string | null>(null);

  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [reasoning, setReasoning] = useState('');
  const [grade, setGrade] = useState<CoachGradeResponse | null>(null);
  const [grading, setGrading] = useState(false);
  const [gradeError, setGradeError] = useState<string | null>(null);

  const [checklist, setChecklist] = useState<Record<string, boolean>>(() =>
    loadBooleanRecord(CHECKLIST_STORAGE_KEY)
  );

  const [journal, setJournal] = useState<JournalEntry[]>(() =>
    loadJournalEntries(JOURNAL_STORAGE_KEY)
  );
  const [tradeType, setTradeType] = useState<'virtual' | 'real' | 'skipped'>('virtual');
  const [tag, setTag] = useState<MistakeTag>('followed_plan');
  const [outcome, setOutcome] = useState<TradeOutcome>('open');
  const [rMultiple, setRMultiple] = useState('');
  const [emotion, setEmotion] = useState('');
  const [lessonLearned, setLessonLearned] = useState('');
  const [ioStatus, setIoStatus] = useState<string | null>(null);

  const lessonAbortRef = useRef<AbortController | null>(null);
  const importRef = useRef<HTMLInputElement | null>(null);

  const showAnalytics = experienceLevel === 'expert';

  useEffect(() => {
    try {
      window.localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(checklist));
    } catch {
      // Ignore storage quota
    }
  }, [checklist]);

  useEffect(() => {
    try {
      window.localStorage.setItem(JOURNAL_STORAGE_KEY, JSON.stringify(journal));
    } catch {
      // Ignore storage quota
    }
  }, [journal]);

  const analytics = useMemo(() => computeJournalAnalytics(journal), [journal]);

  const fetchLesson = async (topicPrompt: string, customQuestion?: string) => {
    lessonAbortRef.current?.abort();
    const controller = new AbortController();
    lessonAbortRef.current = controller;

    setSubTab('lesson');
    setActiveTopic(topicPrompt);
    setLesson(null);
    setLessonError(null);
    setSelectedOption(null);
    setReasoning('');
    setGrade(null);
    setGradeError(null);
    setLessonLoading(true);
    try {
      const res = await postJson<CoachLessonResponse>(
        '/api/coach/lesson',
        {
          ticker,
          language,
          topic: topicPrompt,
          customQuestion: customQuestion || '',
        },
        { signal: controller.signal }
      );
      if (controller.signal.aborted) return;
      setLesson(res);
    } catch (err) {
      if (isAbortError(err)) return;
      setLessonError(getLocalizedApiError(err, t));
    } finally {
      if (!controller.signal.aborted) {
        setLessonLoading(false);
      }
    }
  };

  useEffect(() => {
    if (open && requestedTopic) {
      void fetchLesson(requestedTopic);
      onClearRequestedTopic();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, requestedTopic]);

  useEffect(() => {
    lessonAbortRef.current?.abort();
    setLesson(null);
    setGrade(null);
    setLessonError(null);
    setLessonLoading(false);
  }, [language]);

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = customQ.trim();
    if (!cleaned) return;
    void fetchLesson(cleaned, cleaned);
    setCustomQ('');
  };

  const handleGradeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lesson || selectedOption === null) return;
    setGrading(true);
    setGradeError(null);
    try {
      const res = await postJson<CoachGradeResponse>(
        '/api/coach/grade',
        {
          ticker,
          language,
          topic: lesson.topic || activeTopic,
          question: lesson.practiceQuestion.prompt,
          options: lesson.practiceQuestion.options,
          correctIndex: lesson.practiceQuestion.correctIndex,
          selectedIndex: selectedOption,
          reasoning,
        }
      );
      setGrade(res);
    } catch (err) {
      setGradeError(getLocalizedApiError(err, t));
    } finally {
      setGrading(false);
    }
  };

  const handleToggleChecklist = (id: string) => {
    setChecklist((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const completedChecklistCount = CHECKLIST_ITEM_IDS.filter((id) => checklist[id]).length;

  const handleAddJournal = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedLesson = lessonLearned.trim();
    if (!cleanedLesson) return;
    const parsedR = rMultiple.trim() === '' ? undefined : Number(rMultiple);
    const entry: JournalEntry = {
      id: generateId(),
      ticker,
      tradeType,
      tag,
      outcome,
      rMultiple: parsedR !== undefined && Number.isFinite(parsedR) ? parsedR : undefined,
      emotion: emotion.trim() || (language === 'id' ? 'Netral' : 'Neutral'),
      lesson: cleanedLesson,
      createdAt: new Date().toLocaleDateString(language === 'id' ? 'id-ID' : 'en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }),
    };
    setJournal((prev) => [entry, ...prev].slice(0, 100));
    setEmotion('');
    setLessonLearned('');
    setRMultiple('');
    setOutcome('open');
  };

  const handleExportJournal = () => {
    const blob = new Blob([JSON.stringify(journal, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'idx-compass-journal.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJournal = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed: unknown = JSON.parse(String(reader.result || ''));
        const clean = sanitizeJournalEntries(parsed);
        if (clean.length === 0) {
          setIoStatus(t.importInvalid);
          return;
        }
        setJournal(clean);
        setIoStatus(t.importSuccess);
      } catch {
        setIoStatus(t.importInvalid);
      }
    };
    reader.readAsText(file);
  };

  if (!open) return null;

  const groupLabels: Record<string, string> = {
    indicators: t.coachGroupIndicators,
    idx_mechanics: t.coachGroupIdx,
    stockbit_orders: t.coachGroupStockbit,
    ratios: t.coachGroupRatios,
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={t.coachTitle}>
      <button
        type="button"
        onClick={onClose}
        aria-label={t.closeDrawer}
        className="fixed inset-0 bg-black/60 backdrop-blur-[2px] cursor-pointer"
      />

      <div className="relative z-10 w-full max-w-lg h-full bg-[#0E131B] border-l border-white/[0.1] shadow-2xl flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/[0.08] flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-white flex items-center gap-2">
              <GraduationCap className="w-5 h-5 text-sky-400" aria-hidden="true" />
              <span>{t.coachTitle}</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
              {t.coachSubtitle} · <span className="font-mono text-emerald-400">{ticker}.JK</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeDrawer}
            className="w-8 h-8 rounded-lg hover:bg-white/[0.08] text-slate-400 hover:text-white flex items-center justify-center transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Sub-Tabs */}
        <div className="px-5 pt-3 border-b border-white/[0.08] flex items-center gap-5 overflow-x-auto" role="tablist">
          {[
            { id: 'lesson' as const, label: t.coachTabLesson, icon: BookOpen },
            { id: 'checklist' as const, label: t.coachTabChecklist, icon: ClipboardCheck },
            { id: 'journal' as const, label: t.coachTabJournal, icon: NotebookText },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSubTab(tab.id)}
                className={`pb-2.5 text-xs font-medium inline-flex items-center gap-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'border-sky-400 text-white'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {subTab === 'lesson' && (
            <div className="space-y-5">
              <form onSubmit={handleCustomSubmit} className="space-y-2">
                <label htmlFor="coach-custom-q" className="block text-xs font-medium text-slate-300">
                  {t.coachCustomQuestionLabel}
                </label>
                <div className="flex gap-2">
                  <input
                    id="coach-custom-q"
                    type="text"
                    value={customQ}
                    onChange={(e) => setCustomQ(e.target.value)}
                    placeholder={formatTemplate(t.coachCustomQuestionPlaceholder, { ticker })}
                    className="flex-1 h-9 px-3 rounded-lg bg-[#121721] border border-white/[0.1] text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-500/60"
                  />
                  <button
                    type="submit"
                    disabled={lessonLoading || !customQ.trim()}
                    className="h-9 px-3.5 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-[#0B0E14] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {t.coachAskBtn}
                  </button>
                </div>
              </form>

              <div className="space-y-3">
                <div className="text-xs font-medium text-slate-300">
                  {formatTemplate(t.coachSelectTopic, { ticker })}
                </div>
                {(['indicators', 'idx_mechanics', 'stockbit_orders', 'ratios'] as const).map((grp) => (
                  <div key={grp}>
                    <div className="text-[11px] text-slate-500 mb-1.5">{groupLabels[grp]}</div>
                    <div className="flex flex-wrap gap-1.5">
                      {COACH_TOPICS.filter((tp) => tp.group === grp).map((tp) => {
                        const label = t[tp.labelKey as keyof TranslationDict] as string;
                        const active = activeTopic === tp.promptTerm;
                        return (
                          <button
                            key={tp.id}
                            type="button"
                            onClick={() => void fetchLesson(tp.promptTerm)}
                            disabled={lessonLoading}
                            className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                              active
                                ? 'bg-sky-500 text-[#0B0E14] font-semibold'
                                : 'bg-[#121721] border border-white/[0.08] text-slate-300 hover:text-white hover:border-sky-500/40'
                            }`}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              {lessonLoading && (
                <div className="p-4 rounded-xl bg-[#121721] border border-white/[0.08] space-y-3" aria-live="polite">
                  <div className="text-xs text-slate-300 flex items-center gap-2">
                    <RefreshCw className="w-3.5 h-3.5 animate-spin text-sky-400" aria-hidden="true" />
                    <span>{formatTemplate(t.coachLoading, { ticker })}</span>
                  </div>
                  <div className="space-y-2 animate-pulse">
                    <div className="h-4 w-2/3 bg-white/[0.08] rounded" />
                    <div className="h-3 w-full bg-white/[0.05] rounded" />
                  </div>
                </div>
              )}

              {!lessonLoading && lessonError && (
                <div className="p-3.5 rounded-lg bg-rose-950/40 border border-rose-500/30 text-xs text-rose-200 flex items-start gap-2" role="alert">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" aria-hidden="true" />
                  <span>{lessonError}</span>
                </div>
              )}

              {!lessonLoading && !lessonError && !lesson && (
                <p className="text-xs text-slate-400 p-4 rounded-xl border border-dashed border-white/[0.1] leading-relaxed">
                  {t.coachEmptyLesson}
                </p>
              )}

              {!lessonLoading && lesson && (
                <div className="rounded-xl bg-[#121721] border border-white/[0.08] p-4 space-y-4 text-xs">
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-display text-base font-semibold text-white">
                        {lesson.title}
                      </h3>
                      <SourceModeBadge mode={lesson.sourceMode} t={t} />
                    </div>
                    <p className="text-slate-300 mt-1.5 leading-relaxed">
                      {lesson.simpleExplanation}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-white/[0.06]">
                    <div className="font-semibold text-emerald-300 mb-1">
                      {formatTemplate(t.coachExampleHeading, { ticker })}
                    </div>
                    <p className="text-slate-300 leading-relaxed">{lesson.idxExample}</p>
                  </div>

                  <div>
                    <div className="font-semibold text-slate-200 mb-1">{t.coachTakeawaysHeading}</div>
                    <ul className="space-y-1 text-slate-300 list-disc list-inside leading-relaxed">
                      {lesson.keyTakeaways.map((kt, i) => (
                        <li key={i}>{kt}</li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <div className="font-semibold text-amber-300 mb-1">{t.coachMistakeHeading}</div>
                    <p className="text-slate-300 leading-relaxed">{lesson.commonMistake}</p>
                  </div>

                  <form onSubmit={handleGradeSubmit} className="pt-3 border-t border-white/[0.08] space-y-3">
                    <div>
                      <div className="font-semibold text-sky-300 mb-1">{t.coachPracticeHeading}</div>
                      <p className="text-slate-100 leading-relaxed">{lesson.practiceQuestion.prompt}</p>
                      <p className="text-[11px] text-slate-500 mt-1">
                        {t.coachHintLabel}: {lesson.practiceQuestion.hint}
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      {lesson.practiceQuestion.options.map((opt, idx) => {
                        const selected = selectedOption === idx;
                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => {
                              setSelectedOption(idx);
                              setGrade(null);
                            }}
                            aria-pressed={selected}
                            className={`w-full text-left p-2.5 rounded-lg border text-xs transition-colors cursor-pointer ${
                              selected
                                ? 'bg-sky-500/15 border-sky-400/60 text-white'
                                : 'bg-[#0B0E14] border-white/[0.08] text-slate-300 hover:border-white/[0.2]'
                            }`}
                          >
                            <span className="font-mono text-slate-500 mr-2">
                              {String.fromCharCode(65 + idx)}.
                            </span>
                            {opt}
                          </button>
                        );
                      })}
                    </div>

                    <textarea
                      rows={2}
                      value={reasoning}
                      onChange={(e) => setReasoning(e.target.value)}
                      placeholder={t.coachFreeformPlaceholder}
                      className="w-full p-2.5 rounded-lg bg-[#0B0E14] border border-white/[0.1] text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-500/60 resize-none"
                    />

                    <button
                      type="submit"
                      disabled={selectedOption === null || grading}
                      className="h-9 px-4 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-[#0B0E14] text-xs font-semibold cursor-pointer"
                    >
                      {grading ? t.coachGrading : t.coachCheckAnswerBtn}
                    </button>

                    {gradeError && <p className="text-xs text-rose-300" role="alert">{gradeError}</p>}

                    {grade && (
                      <div
                        className={`p-3 rounded-lg border space-y-2 ${
                          grade.isCorrect
                            ? 'bg-emerald-950/35 border-emerald-500/40'
                            : 'bg-amber-950/35 border-amber-500/40'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className={`font-semibold flex items-center gap-1.5 ${grade.isCorrect ? 'text-emerald-300' : 'text-amber-300'}`}>
                            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                            <span>
                              {grade.isCorrect ? t.coachCorrectLabel : t.coachNeedsReviewLabel} · {grade.scoreLabel}
                            </span>
                          </div>
                          <SourceModeBadge mode={grade.sourceMode} t={t} />
                        </div>
                        <p className="text-slate-200 leading-relaxed">{grade.explanation}</p>
                        <div>
                          <span className="font-semibold text-amber-200">{t.coachMissedHeading}: </span>
                          <span className="text-slate-300">{grade.whatYouMissed}</span>
                        </div>
                        <div>
                          <span className="font-semibold text-sky-300">{t.coachNextHabitHeading}: </span>
                          <span className="text-slate-300">{grade.nextHabit}</span>
                        </div>
                      </div>
                    )}
                  </form>

                  <SourceLinks sources={lesson.sources} label={t.sourcesLabel} />
                </div>
              )}
            </div>
          )}

          {subTab === 'checklist' && (
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-display text-base font-semibold text-white">
                    {t.checklistTitle}
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">{t.checklistSubtitle}</p>
                </div>
                <span className="font-mono text-xs text-emerald-300 whitespace-nowrap shrink-0">
                  {formatTemplate(t.checklistProgress, {
                    done: completedChecklistCount,
                    total: CHECKLIST_ITEM_IDS.length,
                  })}
                </span>
              </div>

              <div className="divide-y divide-white/[0.06] rounded-xl bg-[#121721] border border-white/[0.08] overflow-hidden">
                {CHECKLIST_ITEM_IDS.map((id) => {
                  const checked = Boolean(checklist[id]);
                  const item = t.checklistItems[id];
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => handleToggleChecklist(id)}
                      aria-pressed={checked}
                      className="w-full p-4 flex items-start gap-3 text-left hover:bg-white/[0.03] transition-colors cursor-pointer"
                    >
                      {checked ? (
                        <CheckSquare className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                      ) : (
                        <Square className="w-5 h-5 text-slate-500 shrink-0 mt-0.5" aria-hidden="true" />
                      )}
                      <div>
                        <div className={`text-sm font-medium ${checked ? 'text-emerald-200 line-through opacity-80' : 'text-white'}`}>
                          {item.title}
                        </div>
                        <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                          {item.desc}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setChecklist({})}
                className="text-xs text-slate-400 hover:text-slate-200 underline underline-offset-2 cursor-pointer"
              >
                {t.checklistResetBtn}
              </button>
            </div>
          )}

          {subTab === 'journal' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="font-display text-base font-semibold text-white">
                    {t.journalTitle}
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">{t.journalSubtitle}</p>
                </div>

                {showAnalytics && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleExportJournal}
                      className="h-7 px-2.5 rounded-md bg-[#121721] border border-white/[0.1] text-[11px] text-slate-300 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Download className="w-3 h-3" aria-hidden="true" />
                      {t.exportJsonBtn}
                    </button>
                    <input
                      ref={importRef}
                      type="file"
                      accept="application/json"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleImportJournal(file);
                        e.target.value = '';
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => importRef.current?.click()}
                      className="h-7 px-2.5 rounded-md bg-[#121721] border border-white/[0.1] text-[11px] text-slate-300 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Upload className="w-3 h-3" aria-hidden="true" />
                      {t.importJsonBtn}
                    </button>
                  </div>
                )}
              </div>

              {ioStatus && <p className="text-xs text-emerald-300">{ioStatus}</p>}

              {/* Expert Trade Journal Analytics */}
              {showAnalytics && journal.length > 0 && (
                <div className="rounded-xl bg-[#121721] border border-white/[0.08] p-3.5 space-y-2.5">
                  <div className="text-xs font-semibold text-slate-200">{t.journalAnalyticsTitle}</div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div>
                      <div className="text-[11px] text-slate-400">{t.journalStatWinRate}</div>
                      <div className="font-mono font-semibold text-white tabular-nums mt-0.5">
                        {analytics.winRatePct !== null ? `${analytics.winRatePct.toFixed(0)}%` : t.journalStatNone}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-400">{t.journalStatAvgR}</div>
                      <div className="font-mono font-semibold text-emerald-300 tabular-nums mt-0.5">
                        {analytics.avgRMultiple !== null ? `${analytics.avgRMultiple.toFixed(2)}R` : t.journalStatNone}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-400">{t.journalStatProfitFactor}</div>
                      <div className="font-mono font-semibold text-sky-300 tabular-nums mt-0.5">
                        {analytics.profitFactor !== null ? analytics.profitFactor.toFixed(2) : t.journalStatNone}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-400">{t.journalStatExpectancy}</div>
                      <div className="font-mono font-semibold text-white tabular-nums mt-0.5">
                        {analytics.expectancyR !== null ? `${analytics.expectancyR.toFixed(2)}R` : t.journalStatNone}
                      </div>
                    </div>
                  </div>
                  {analytics.topMistakeTag && (
                    <div className="text-[11px] text-amber-300 pt-2 border-t border-white/[0.06]">
                      {t.journalStatTopMistake}: {t.mistakeTags[analytics.topMistakeTag]}
                    </div>
                  )}
                </div>
              )}

              <form onSubmit={handleAddJournal} className="rounded-xl bg-[#121721] border border-white/[0.08] p-4 space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="j-type" className="block text-slate-400 mb-1">
                      {t.journalTradeType}
                    </label>
                    <select
                      id="j-type"
                      value={tradeType}
                      onChange={(e) => setTradeType(e.target.value as 'virtual' | 'real' | 'skipped')}
                      className="w-full h-9 px-2.5 rounded-lg bg-[#0B0E14] border border-white/[0.1] text-slate-100 focus:outline-none focus:border-sky-500/60"
                    >
                      <option value="virtual">{t.journalTypeVirtual}</option>
                      <option value="real">{t.journalTypeReal}</option>
                      <option value="skipped">{t.journalTypeSkipped}</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="j-tag" className="block text-slate-400 mb-1">
                      {t.journalTagLabel}
                    </label>
                    <select
                      id="j-tag"
                      value={tag}
                      onChange={(e) => setTag(e.target.value as MistakeTag)}
                      className="w-full h-9 px-2.5 rounded-lg bg-[#0B0E14] border border-white/[0.1] text-slate-100 focus:outline-none focus:border-sky-500/60"
                    >
                      {MISTAKE_TAGS.map((mt) => (
                        <option key={mt} value={mt}>
                          {t.mistakeTags[mt]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="j-outcome" className="block text-slate-400 mb-1">
                      {t.journalOutcomeLabel}
                    </label>
                    <select
                      id="j-outcome"
                      value={outcome}
                      onChange={(e) => setOutcome(e.target.value as TradeOutcome)}
                      className="w-full h-9 px-2.5 rounded-lg bg-[#0B0E14] border border-white/[0.1] text-slate-100 focus:outline-none focus:border-sky-500/60"
                    >
                      {(['open', 'win', 'loss', 'breakeven'] as TradeOutcome[]).map((oc) => (
                        <option key={oc} value={oc}>
                          {t.journalOutcomes[oc]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="j-rmult" className="block text-slate-400 mb-1">
                      {t.journalRLabel}
                    </label>
                    <input
                      id="j-rmult"
                      type="number"
                      step="0.1"
                      value={rMultiple}
                      onChange={(e) => setRMultiple(e.target.value)}
                      placeholder={t.journalRPlaceholder}
                      className="w-full h-9 px-3 rounded-lg bg-[#0B0E14] border border-white/[0.1] text-slate-100 placeholder:text-slate-500 tabular-nums focus:outline-none focus:border-sky-500/60"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="j-emotion" className="block text-slate-400 mb-1">
                    {t.journalEmotionLabel}
                  </label>
                  <input
                    id="j-emotion"
                    type="text"
                    value={emotion}
                    onChange={(e) => setEmotion(e.target.value)}
                    placeholder={t.journalEmotionPlaceholder}
                    className="w-full h-9 px-3 rounded-lg bg-[#0B0E14] border border-white/[0.1] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-500/60"
                  />
                </div>

                <div>
                  <label htmlFor="j-lesson" className="block text-slate-400 mb-1">
                    {t.journalLessonLabel}
                  </label>
                  <textarea
                    id="j-lesson"
                    rows={2}
                    value={lessonLearned}
                    onChange={(e) => setLessonLearned(e.target.value)}
                    placeholder={t.journalLessonPlaceholder}
                    className="w-full p-2.5 rounded-lg bg-[#0B0E14] border border-white/[0.1] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-500/60 resize-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={!lessonLearned.trim()}
                  className="h-9 px-4 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-[#0B0E14] font-semibold cursor-pointer"
                >
                  {t.journalSaveBtn}
                </button>
              </form>

              <div className="space-y-2">
                {journal.length > 0 && (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => setJournal([])}
                      className="text-[11px] text-slate-500 hover:text-rose-400 cursor-pointer"
                    >
                      {t.journalClearAll}
                    </button>
                  </div>
                )}

                {journal.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-8">{t.journalEmpty}</p>
                ) : (
                  <div className="divide-y divide-white/[0.06] rounded-xl bg-[#121721] border border-white/[0.08] px-4">
                    {journal.map((entry) => (
                      <div key={entry.id} className="py-3.5 space-y-1.5 text-xs">
                        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                          <span className="font-mono">
                            <strong className="text-slate-200">{entry.ticker}.JK</strong> ·{' '}
                            {entry.tradeType === 'virtual'
                              ? t.journalTypeVirtual
                              : entry.tradeType === 'real'
                                ? t.journalTypeReal
                                : t.journalTypeSkipped}{' '}
                            · <span className="text-sky-300 font-sans font-medium">{t.mistakeTags[entry.tag]}</span>
                            {entry.outcome && (
                              <span className="ml-1.5 text-slate-300 font-sans">
                                · {t.journalOutcomes[entry.outcome]}
                              </span>
                            )}
                            {typeof entry.rMultiple === 'number' && (
                              <span className={`ml-1.5 font-mono tabular-nums ${entry.rMultiple >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                                ({entry.rMultiple >= 0 ? '+' : ''}{entry.rMultiple.toFixed(1)}R)
                              </span>
                            )}
                          </span>
                          <span className="font-mono">{entry.createdAt}</span>
                        </div>
                        <p className="text-slate-200 leading-relaxed">{entry.lesson}</p>
                        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                          <span>{entry.emotion}</span>
                          <button
                            type="button"
                            onClick={() => setJournal((prev) => prev.filter((j) => j.id !== entry.id))}
                            aria-label={`${t.journalDelete} ${entry.ticker}`}
                            className="inline-flex items-center gap-1 hover:text-rose-400 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" aria-hidden="true" />
                            <span>{t.journalDelete}</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
