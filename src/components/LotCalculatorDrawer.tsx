import React, { useMemo, useState } from 'react';
import { X, Calculator, ShieldAlert, Trash2, Sparkles, Check } from 'lucide-react';
import type { ExperienceLevel } from '../types/idx';
import type { TranslationDict } from '../i18n/translations';
import {
  calculateAraArbBand,
  calculateIdxPosition,
  formatIdr,
  getIdxTickSize,
  roundDownToIdxTick,
  roundUpToIdxTick,
} from '../utils/idxMath';
import { generateId } from '../utils/storage';

interface SavedSetupNote {
  id: string;
  ticker: string;
  entry: number;
  target: number;
  stopLoss: number;
  lots: number;
  note: string;
  createdAt: string;
}

interface LotCalculatorDrawerProps {
  open: boolean;
  onClose: () => void;
  activeSymbol: string;
  lastPrice: number | null;
  atr14: number | null;
  experienceLevel: ExperienceLevel;
  t: TranslationDict;
}

const NOTES_STORAGE_KEY = 'idx_compass_paper_notes_v1';

function loadNotes(): SavedSetupNote[] {
  try {
    const raw = window.localStorage.getItem(NOTES_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((n): n is SavedSetupNote => {
        if (!n || typeof n !== 'object') return false;
        const item = n as Record<string, unknown>;
        return (
          typeof item.id === 'string' &&
          typeof item.ticker === 'string' &&
          typeof item.entry === 'number' &&
          typeof item.target === 'number' &&
          typeof item.stopLoss === 'number' &&
          typeof item.lots === 'number' &&
          typeof item.note === 'string'
        );
      })
      .slice(0, 30);
  } catch {
    return [];
  }
}

export const LotCalculatorDrawer: React.FC<LotCalculatorDrawerProps> = ({
  open,
  onClose,
  activeSymbol,
  lastPrice,
  atr14,
  experienceLevel,
  t,
}) => {
  const [capital, setCapital] = useState('100000000');
  const [riskPct, setRiskPct] = useState('1.5');
  const [entry, setEntry] = useState('9500');
  const [target, setTarget] = useState('10400');
  const [stopLoss, setStopLoss] = useState('9100');
  const [isFca, setIsFca] = useState(false);
  const [noteText, setNoteText] = useState('');
  const [notes, setNotes] = useState<SavedSetupNote[]>(() => loadNotes());

  const parsedEntry = Number(entry) || 0;
  const parsedTarget = Number(target) || 0;
  const parsedStop = Number(stopLoss) || 0;

  const result = useMemo(
    () =>
      calculateIdxPosition({
        accountCapital: Number(capital) || 0,
        riskPercent: Number(riskPct) || 0,
        entryPrice: parsedEntry,
        targetPrice: parsedTarget,
        stopLossPrice: parsedStop,
      }),
    [capital, riskPct, parsedEntry, parsedTarget, parsedStop]
  );

  const araArb = useMemo(
    () => calculateAraArbBand(parsedEntry > 0 ? parsedEntry : lastPrice ?? 0, isFca),
    [parsedEntry, lastPrice, isFca]
  );

  if (!open) return null;

  const handleUseLastPrice = () => {
    if (!lastPrice || lastPrice <= 0) return;
    const base = roundDownToIdxTick(lastPrice);
    setEntry(String(base));
    const step = Math.max(getIdxTickSize(base) * 4, base * 0.04);
    setStopLoss(String(Math.max(50, roundDownToIdxTick(base - step))));
    setTarget(String(roundUpToIdxTick(base + step * 2)));
  };

  const handleSnapTicks = () => {
    if (parsedEntry > 0) setEntry(String(roundDownToIdxTick(parsedEntry)));
    if (parsedStop > 0) setStopLoss(String(roundDownToIdxTick(parsedStop)));
    if (parsedTarget > 0) setTarget(String(roundUpToIdxTick(parsedTarget)));
  };

  const handleApplyAtrStop = (mult: number) => {
    if (!atr14 || parsedEntry <= 0) return;
    const rawStop = Math.max(50, parsedEntry - atr14 * mult);
    setStopLoss(String(roundDownToIdxTick(rawStop)));
  };

  const handleSaveNote = () => {
    const trimmed = noteText.trim();
    if (!trimmed || !result.isValid) return;
    const next: SavedSetupNote[] = [
      {
        id: generateId(),
        ticker: activeSymbol,
        entry: parsedEntry,
        target: parsedTarget,
        stopLoss: parsedStop,
        lots: result.recommendedLots,
        note: trimmed.slice(0, 400),
        createdAt: new Date().toISOString(),
      },
      ...notes,
    ].slice(0, 30);
    setNotes(next);
    setNoteText('');
    try {
      window.localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota errors
    }
  };

  const handleDeleteNote = (id: string) => {
    const next = notes.filter((n) => n.id !== id);
    setNotes(next);
    try {
      window.localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota errors
    }
  };

  const handleLoadSetup = (n: SavedSetupNote) => {
    setEntry(String(n.entry));
    setTarget(String(n.target));
    setStopLoss(String(n.stopLoss));
  };

  const errorMessage = (() => {
    if (result.isValid) return null;
    switch (result.validationError) {
      case 'risk_out_of_range':
        return t.calcErrorRiskRange;
      case 'stop_above_entry':
        return t.calcErrorStopAboveEntry;
      case 'target_below_entry':
        return t.calcErrorTargetBelowEntry;
      case 'capital_too_low':
        return t.calcErrorCapitalTooLow;
      default:
        return t.calcErrorMissing;
    }
  })();

  const showIntermediate = experienceLevel === 'intermediate' || experienceLevel === 'expert';
  const showExpert = experienceLevel === 'expert';

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="absolute inset-0 bg-slate-950/70 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={t.calcTitle}
        className="relative w-full max-w-md bg-[#0b1120] border-l border-slate-800 h-full flex flex-col shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-slate-800/80">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Calculator className="w-4 h-4 text-emerald-400 shrink-0" />
              <h2 className="text-sm font-semibold text-white truncate">{t.calcTitle}</h2>
            </div>
            <p className="text-[11px] text-slate-400 mt-1">{t.calcSubtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeDrawer}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {/* Quick Actions */}
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-slate-400 font-medium tabular-nums">
              {activeSymbol}.JK
              {lastPrice ? ` · ${formatIdr(lastPrice)}` : ''}
            </span>
            {lastPrice && lastPrice > 0 && (
              <button
                type="button"
                onClick={handleUseLastPrice}
                className="text-emerald-400 hover:text-emerald-300 font-medium transition-colors"
              >
                {t.calcUseLastPrice}
              </button>
            )}
          </div>

          {/* Inputs */}
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="block text-[11px] text-slate-400 mb-1">{t.calcCapital}</span>
              <input
                type="number"
                min={0}
                step={1000000}
                value={capital}
                onChange={(e) => setCapital(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-slate-900 border border-slate-800 text-sm text-white tabular-nums focus:outline-none focus:border-emerald-500/60"
              />
            </label>
            <label className="block">
              <span className="block text-[11px] text-slate-400 mb-1">{t.calcRiskPct}</span>
              <input
                type="number"
                min={0.1}
                max={100}
                step={0.25}
                value={riskPct}
                onChange={(e) => setRiskPct(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-slate-900 border border-slate-800 text-sm text-white tabular-nums focus:outline-none focus:border-emerald-500/60"
              />
            </label>
            <label className="block col-span-2 sm:col-span-1">
              <span className="block text-[11px] text-slate-400 mb-1">{t.calcEntry}</span>
              <input
                type="number"
                min={50}
                value={entry}
                onChange={(e) => setEntry(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-slate-900 border border-slate-800 text-sm text-white tabular-nums focus:outline-none focus:border-emerald-500/60"
              />
            </label>
            <label className="block">
              <span className="block text-[11px] text-slate-400 mb-1">{t.calcTarget}</span>
              <input
                type="number"
                min={50}
                value={target}
                onChange={(e) => setTarget(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-slate-900 border border-slate-800 text-sm text-white tabular-nums focus:outline-none focus:border-emerald-500/60"
              />
            </label>
            <label className="block col-span-2">
              <span className="block text-[11px] text-slate-400 mb-1">{t.calcStopLoss}</span>
              <input
                type="number"
                min={50}
                value={stopLoss}
                onChange={(e) => setStopLoss(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-slate-900 border border-slate-800 text-sm text-white tabular-nums focus:outline-none focus:border-emerald-500/60"
              />
            </label>
          </div>

          {/* Expert ATR14 Stop Helper */}
          {showExpert && (
            <div className="pt-3 border-t border-slate-800/80 space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-300 font-medium flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-sky-400" />
                  {t.calcAtrHelperTitle}
                </span>
                {atr14 !== null && (
                  <span className="text-slate-400 tabular-nums">ATR(14): {formatIdr(atr14, true)}</span>
                )}
              </div>
              {atr14 !== null ? (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleApplyAtrStop(1.5)}
                    className="flex-1 h-8 rounded-md bg-slate-900 border border-slate-700/80 text-xs text-slate-200 hover:border-sky-500/50 hover:text-white transition-colors"
                  >
                    {t.calcAtrSet15}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApplyAtrStop(2)}
                    className="flex-1 h-8 rounded-md bg-slate-900 border border-slate-700/80 text-xs text-slate-200 hover:border-sky-500/50 hover:text-white transition-colors"
                  >
                    {t.calcAtrSet20}
                  </button>
                </div>
              ) : (
                <p className="text-[11px] text-slate-500">{t.calcAtrUnavailable}</p>
              )}
            </div>
          )}

          {/* Off-Tick Warning */}
          {result.offTickWarning && (
            <div className="flex items-start justify-between gap-3 rounded-lg bg-amber-500/10 border border-amber-500/25 px-3 py-2.5 text-[11px] text-amber-200">
              <span>{t.calcOffTickWarning}</span>
              <button
                type="button"
                onClick={handleSnapTicks}
                className="shrink-0 font-semibold text-amber-300 underline hover:text-white"
              >
                {t.calcSnapTicksBtn}
              </button>
            </div>
          )}

          {/* Validation Error or Output Summary */}
          {errorMessage ? (
            <div className="rounded-lg bg-rose-500/10 border border-rose-500/25 px-3 py-2.5 text-xs text-rose-200">
              {errorMessage}
            </div>
          ) : (
            <div className="rounded-xl bg-slate-900/70 border border-slate-800 p-4 space-y-3">
              <div className="flex items-baseline justify-between">
                <div>
                  <p className="text-[11px] text-slate-400">{t.calcLotsLabel}</p>
                  <p className="text-2xl font-semibold text-white tabular-nums mt-0.5">
                    {result.recommendedLots} <span className="text-sm font-normal text-slate-400">{t.notesLotsWord}</span>
                  </p>
                  <p className="text-[11px] text-slate-500 tabular-nums">
                    {result.totalShares.toLocaleString('id-ID')} {t.calcSharesUnit}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[11px] text-slate-400">{t.calcRiskReward}</p>
                  <p
                    className={`text-lg font-semibold tabular-nums mt-0.5 ${
                      result.isRiskRewardFavorable ? 'text-emerald-400' : 'text-amber-400'
                    }`}
                  >
                    1 : {result.rewardToRiskRatio.toFixed(2)}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    {result.isRiskRewardFavorable ? t.calcFavorable : t.calcUnfavorable}
                  </p>
                </div>
              </div>

              {!result.isRiskRewardFavorable && (
                <p className="text-[11px] text-amber-300/90 leading-relaxed">
                  {t.calcUnfavorableHint}
                </p>
              )}

              <div className="pt-3 border-t border-slate-800 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-400">{t.calcMaxRiskBudget}</span>
                  <span className="text-slate-200 tabular-nums">{formatIdr(result.maxRiskAmount)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">{t.calcTotalBuyCost}</span>
                  <span className="text-white font-medium tabular-nums">{formatIdr(result.totalBuyCost)}</span>
                </div>
                <div className="flex justify-between text-[11px] text-slate-500">
                  <span>{t.calcBuyFeeNote}</span>
                  <span className="tabular-nums">{formatIdr(result.buyFee)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">{t.calcNetProfitTarget}</span>
                  <span className="text-emerald-400 font-medium tabular-nums">
                    +{formatIdr(result.netProfitAtTarget)} ({result.netReturnPercent.toFixed(2)}%)
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">{t.calcNetLossStop}</span>
                  <span className="text-rose-400 font-medium tabular-nums">
                    {formatIdr(result.netLossAtStop)} (-{result.netLossPercentOfAccount.toFixed(2)}%)
                  </span>
                </div>
                <div className="flex justify-between text-[11px] text-slate-500">
                  <span>{t.calcSellFeeNote}</span>
                  <span className="tabular-nums">{formatIdr(result.targetSellFee)}</span>
                </div>
                <div className="flex justify-between pt-2 border-t border-slate-800/80">
                  <span className="text-slate-400">{t.calcBreakeven}</span>
                  <span className="text-slate-100 tabular-nums">
                    {formatIdr(result.breakevenPrice, true)}
                    <span className="text-slate-500 text-[11px] ml-1.5">
                      ({t.calcBreakevenTick}: {formatIdr(result.breakevenTickPrice)})
                    </span>
                  </span>
                </div>
              </div>

              {/* Intermediate 50/50 Partial TP Split */}
              {showIntermediate && result.partialTpSplit && (
                <div className="pt-3 border-t border-slate-800/80 space-y-1.5 text-xs">
                  <p className="font-medium text-sky-300">{t.calcPartialTpTitle}</p>
                  <p className="text-[11px] text-slate-500">{t.calcPartialTpDesc}</p>
                  <div className="flex justify-between text-[11px] pt-1">
                    <span className="text-slate-400">
                      {t.calcPartialTp1} · {result.partialTpSplit.tp1Lots} {t.notesLotsWord} @ {formatIdr(result.partialTpSplit.tp1Price)}
                    </span>
                    <span className="text-emerald-300 tabular-nums">
                      +{formatIdr(result.partialTpSplit.tp1NetProfit)}
                    </span>
                  </div>
                  <div className="flex justify-between text-[11px]">
                    <span className="text-slate-400">
                      {t.calcPartialTp2} · {result.partialTpSplit.tp2Lots} {t.notesLotsWord} @ {formatIdr(parsedTarget)}
                    </span>
                    <span className="text-slate-300 tabular-nums">{t.calcPartialTpTotal}: +{formatIdr(result.partialTpSplit.combinedNetProfit)}</span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ARA / ARB Guardrail */}
          {araArb && (
            <div className="pt-3 border-t border-slate-800/80 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-medium text-slate-200">
                  <ShieldAlert className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>{t.araArbTitle}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsFca((v) => !v)}
                  className={`inline-flex items-center gap-1 text-[11px] px-2 py-1 rounded border transition-colors ${
                    isFca
                      ? 'bg-amber-500/15 border-amber-500/40 text-amber-200'
                      : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {isFca && <Check className="w-3 h-3" />}
                  {t.araFcaToggle}
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-lg bg-slate-900/60 border border-slate-800 p-2.5">
                  <p className="text-[11px] text-slate-400">{t.araLabel}</p>
                  <p className="text-sm font-semibold text-emerald-400 tabular-nums mt-0.5">
                    {formatIdr(araArb.araPrice)}
                  </p>
                </div>
                <div className="rounded-lg bg-slate-900/60 border border-slate-800 p-2.5">
                  <p className="text-[11px] text-slate-400">{t.arbLabel}</p>
                  <p className="text-sm font-semibold text-rose-400 tabular-nums mt-0.5">
                    {formatIdr(araArb.arbPrice)}
                  </p>
                </div>
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                {t.araLimitLabel}: ±{araArb.limitPercent}% · {isFca ? t.araFcaNote : t.araArbDesc}
              </p>
            </div>
          )}

          {/* Paper Trade Notes */}
          <div className="pt-3 border-t border-slate-800/80 space-y-2.5">
            <h3 className="text-xs font-medium text-slate-200">{t.notesTitle}</h3>
            <textarea
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              rows={2}
              placeholder={t.notesPlaceholder}
              className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500/60 resize-none"
            />
            <button
              type="button"
              onClick={handleSaveNote}
              disabled={!noteText.trim() || !result.isValid}
              className="w-full h-9 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-xs font-medium text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              {t.notesSaveBtn}
            </button>
            {notes.length === 0 ? (
              <p className="text-[11px] text-slate-500">{t.notesEmpty}</p>
            ) : (
              <div className="space-y-2 pt-1">
                {notes.map((n) => (
                  <div
                    key={n.id}
                    className="rounded-lg bg-slate-900/60 border border-slate-800/80 p-2.5 text-xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-white tabular-nums">
                        {n.ticker} · {n.lots} {t.notesLotsWord}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleLoadSetup(n)}
                          className="text-[11px] text-emerald-400 hover:text-emerald-300"
                        >
                          {t.notesApplyToCalc}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteNote(n.id)}
                          aria-label={t.notesDelete}
                          className="text-slate-500 hover:text-rose-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-400 tabular-nums">
                      E {formatIdr(n.entry)} · T {formatIdr(n.target)} · SL {formatIdr(n.stopLoss)}
                    </p>
                    <p className="text-[11px] text-slate-300 leading-relaxed">{n.note}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
};
