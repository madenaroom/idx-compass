import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search, Star, Calculator, Clock } from 'lucide-react';
import type { ExperienceLevel, Language } from '../types/idx';
import type { TranslationDict } from '../i18n/translations';
import { POPULAR_IDX_STOCKS } from '../data/idxStocks';
import { getIdxMarketClock, normalizeIdxTicker } from '../utils/idxMath';
import { PWAInstallButton } from './PWAInstallButton';

interface WorkspaceStripProps {
  activeTicker: string;
  onSelectTicker: (symbol: string) => void;
  isInWatchlist: boolean;
  onToggleWatchlist: (symbol: string) => void;
  language: Language;
  onChangeLanguage: (lang: Language) => void;
  experienceLevel: ExperienceLevel;
  onChangeExperienceLevel: (level: ExperienceLevel) => void;
  onOpenLotCalc: () => void;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  t: TranslationDict;
}

export function WorkspaceStrip({
  activeTicker,
  onSelectTicker,
  isInWatchlist,
  onToggleWatchlist,
  language,
  onChangeLanguage,
  experienceLevel,
  onChangeExperienceLevel,
  onOpenLotCalc,
  searchInputRef,
  t,
}: WorkspaceStripProps) {
  const [query, setQuery] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [clock, setClock] = useState(() => getIdxMarketClock());
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const id = setInterval(() => setClock(getIdxMarketClock()), 30000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return POPULAR_IDX_STOCKS.slice(0, 8);
    return POPULAR_IDX_STOCKS.filter(
      (s) =>
        s.symbol.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        (language === 'id' ? s.sectorId : s.sectorEn).toLowerCase().includes(q)
    ).slice(0, 8);
  }, [query, language]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const norm = normalizeIdxTicker(query);
    if (!norm.isValid) {
      setErrorMsg(t.searchInvalid);
      return;
    }
    setErrorMsg(null);
    onSelectTicker(norm.symbol);
    setQuery('');
    setDropdownOpen(false);
  };

  const handlePick = (symbol: string) => {
    setErrorMsg(null);
    onSelectTicker(symbol);
    setQuery('');
    setDropdownOpen(false);
  };

  const sessionTone =
    clock.state === 'session_1' || clock.state === 'session_2' || clock.state === 'closing_auction'
      ? 'text-emerald-400'
      : clock.state === 'pre_open' || clock.state === 'break' || clock.state === 'post_market'
        ? 'text-amber-300'
        : 'text-slate-400';

  const levelOptions: Array<{ value: ExperienceLevel; label: string }> = [
    { value: 'beginner', label: t.levelBeginner },
    { value: 'intermediate', label: t.levelIntermediate },
    { value: 'expert', label: t.levelExpert },
  ];

  return (
    <div className="bg-[#0E131D] border-b border-white/[0.06]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
        {/* Left: Ticker Search + Active Symbol + Watch + Session Clock */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 min-w-0 w-full sm:w-auto sm:flex-1">
          <div ref={containerRef} className="relative w-full sm:w-64 sm:shrink-0 min-w-0">
            <form onSubmit={handleSubmit} className="relative flex items-center">
              <Search
                className="w-3.5 h-3.5 text-slate-400 absolute left-3 pointer-events-none"
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onFocus={() => setDropdownOpen(true)}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setErrorMsg(null);
                  setDropdownOpen(true);
                }}
                aria-label={t.searchPlaceholder}
                placeholder={t.searchPlaceholder}
                className="w-full h-9 pl-8 pr-16 rounded-lg bg-[#121721] border border-white/[0.09] text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500/60 transition-colors"
              />
              <button
                type="submit"
                className="absolute right-1 h-7 px-2.5 rounded-md bg-white/[0.07] hover:bg-white/[0.13] text-[11px] font-medium text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t.searchButton}
              </button>
            </form>

            {errorMsg && (
              <div
                role="alert"
                className="absolute left-0 right-0 mt-1 px-3 py-2 rounded-lg bg-rose-950/95 border border-rose-500/40 text-xs text-rose-200 z-40"
              >
                {errorMsg}
              </div>
            )}

            {dropdownOpen && !errorMsg && (
              <div className="absolute left-0 right-0 mt-1 rounded-lg bg-[#121721] border border-white/[0.12] shadow-2xl overflow-hidden z-40 max-h-72 overflow-y-auto">
                <div className="px-3 py-1.5 text-[11px] font-medium text-slate-400 border-b border-white/[0.06]">
                  {t.popularStocks}
                </div>
                {suggestions.length === 0 ? (
                  <div className="px-3 py-2.5 text-xs text-slate-400">
                    {normalizeIdxTicker(query).isValid ? (
                      <button
                        type="button"
                        onClick={() => handlePick(normalizeIdxTicker(query).symbol)}
                        className="w-full text-left text-emerald-400 hover:text-emerald-300 font-mono cursor-pointer"
                      >
                        {t.searchButton}: {normalizeIdxTicker(query).yahooTicker}
                      </button>
                    ) : (
                      <span>{t.searchInvalid}</span>
                    )}
                  </div>
                ) : (
                  <ul role="listbox" aria-label={t.popularStocks}>
                    {suggestions.map((stock) => {
                      const isSelected = stock.symbol === activeTicker;
                      return (
                        <li key={stock.symbol}>
                          <button
                            type="button"
                            onClick={() => handlePick(stock.symbol)}
                            className={`w-full px-3 py-2 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-emerald-500/12 text-white'
                                : 'hover:bg-white/[0.05] text-slate-200'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-xs font-semibold text-white">
                                  {stock.symbol}.JK
                                </span>
                                <span className="text-[11px] text-slate-400 truncate">
                                  {stock.name}
                                </span>
                              </div>
                            </div>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}
          </div>

          {/* Active Ticker + Watch Toggle */}
          <div className="flex items-center gap-2 shrink-0">
            <span className="font-mono text-sm font-semibold text-white tabular-nums">
              {activeTicker}.JK
            </span>
            <button
              type="button"
              onClick={() => onToggleWatchlist(activeTicker)}
              aria-pressed={isInWatchlist}
              className={`h-8 px-2.5 rounded-md inline-flex items-center gap-1.5 text-xs font-medium border transition-colors cursor-pointer ${
                isInWatchlist
                  ? 'bg-amber-500/12 border-amber-500/35 text-amber-200'
                  : 'bg-transparent border-white/[0.1] text-slate-300 hover:text-white hover:border-white/[0.2]'
              }`}
            >
              <Star
                className={`w-3.5 h-3.5 ${isInWatchlist ? 'fill-amber-300 text-amber-300' : ''}`}
                aria-hidden="true"
              />
              <span>{isInWatchlist ? t.inWatchlist : t.addToWatchlist}</span>
            </button>
          </div>

          {/* Unboxed Quiet IDX Session Clock */}
          <div className="hidden xl:flex items-center gap-1.5 text-[11px] text-slate-400 2xl:pl-2.5 2xl:border-l 2xl:border-white/[0.08] tabular-nums whitespace-nowrap">
            <Clock className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
            <span className={`font-medium ${sessionTone}`}>
              {t.sessionStates[clock.state]}
            </span>
            <span className="text-slate-600">·</span>
            <span>{clock.wibTime} WIB / {clock.witaTime} WITA</span>
            <span className="text-slate-600">·</span>
            <span>{t.lotRuleNote}</span>
          </div>
        </div>

        {/* Right: Lot Calc, Experience Level, EN | ID, Install App */}
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto min-w-0">
          <button
            type="button"
            onClick={onOpenLotCalc}
            className="h-8 px-2.5 rounded-md bg-[#121721] border border-white/[0.1] hover:border-emerald-500/40 text-xs font-medium text-slate-200 hover:text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Calculator className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
            <span>{t.lotCalcButton}</span>
          </button>

          {/* Experience Level Switcher */}
          <div
            role="group"
            aria-label={t.levelLabel}
            className="inline-flex flex-wrap sm:flex-nowrap items-center p-0.5 rounded-md bg-[#121721] border border-white/[0.09] max-w-full"
          >
            {levelOptions.map((opt) => {
              const active = experienceLevel === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onChangeExperienceLevel(opt.value)}
                  className={`px-2 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-white/[0.12] text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {/* EN | ID Switcher */}
          <div
            role="group"
            aria-label="Language switcher"
            className="inline-flex items-center p-0.5 rounded-md bg-[#121721] border border-white/[0.09]"
          >
            <button
              type="button"
              onClick={() => onChangeLanguage('en')}
              aria-pressed={language === 'en'}
              className={`px-2 py-1 text-[11px] font-mono font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                language === 'en'
                  ? 'bg-emerald-500 text-[#0B0E14] font-semibold'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => onChangeLanguage('id')}
              aria-pressed={language === 'id'}
              className={`px-2 py-1 text-[11px] font-mono font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                language === 'id'
                  ? 'bg-emerald-500 text-[#0B0E14] font-semibold'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              ID
            </button>
          </div>

          <PWAInstallButton t={t} />
        </div>
      </div>
    </div>
  );
}
