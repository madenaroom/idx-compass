import React from 'react';
import {
  CandlestickChart,
  Star,
  FileBarChart2,
  BrainCircuit,
  GraduationCap,
  TrendingUp,
} from 'lucide-react';
import type { MainTab } from '../types/idx';
import type { TranslationDict } from '../i18n/translations';

interface TopHeaderProps {
  activeTab: MainTab;
  onSelectTab: (tab: MainTab) => void;
  onToggleCoach: () => void;
  coachOpen: boolean;
  watchlistCount: number;
  t: TranslationDict;
}

export function TopHeader({
  activeTab,
  onSelectTab,
  onToggleCoach,
  coachOpen,
  watchlistCount,
  t,
}: TopHeaderProps) {
  const tabs: Array<{ id: MainTab; label: string; icon: React.ReactNode }> = [
    { id: 'chart', label: t.tabChart, icon: <CandlestickChart className="w-4 h-4 shrink-0" aria-hidden="true" /> },
    {
      id: 'watchlist',
      label: t.tabWatchlist,
      icon: <Star className="w-4 h-4 shrink-0" aria-hidden="true" />,
    },
    { id: 'fundamentals', label: t.tabFundamentals, icon: <FileBarChart2 className="w-4 h-4 shrink-0" aria-hidden="true" /> },
    { id: 'brains', label: t.tabBrains, icon: <BrainCircuit className="w-4 h-4 shrink-0" aria-hidden="true" /> },
  ];

  return (
    <header className="sticky top-0 z-30 bg-[#0B0E14]/95 backdrop-blur-md border-b border-white/[0.08]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
        {/* Zone 1: Brand */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
            <TrendingUp className="w-4 h-4" aria-hidden="true" />
          </div>
          <span className="font-display font-bold text-base tracking-tight text-white whitespace-nowrap shrink-0">
            {t.brandName}
          </span>
        </div>

        {/* Zone 2: Primary Navigation Tabs (desktop center) */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-1 min-w-0"
        >
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onSelectTab(tab.id)}
                className={`relative h-14 px-3.5 inline-flex items-center gap-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive ? 'text-white' : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
                {tab.id === 'watchlist' && watchlistCount > 0 && (
                  <span className="text-[11px] text-slate-500 tabular-nums">({watchlistCount})</span>
                )}
                {isActive && (
                  <span className="absolute bottom-0 left-3 right-3 h-0.5 bg-emerald-400 rounded-full" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single Primary Action */}
        <button
          type="button"
          onClick={onToggleCoach}
          aria-expanded={coachOpen}
          className={`h-9 px-3.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            coachOpen
              ? 'bg-sky-500 text-[#0B0E14] font-semibold'
              : 'bg-sky-500/12 border border-sky-500/35 text-sky-300 hover:bg-sky-500/20'
          }`}
        >
          <GraduationCap className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{t.coachMe}</span>
        </button>
      </div>

      {/* Mobile scrollable navigation row */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden border-t border-white/[0.06] overflow-x-auto no-scrollbar px-3"
      >
        <div className="flex items-center gap-1 min-w-max">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onSelectTab(tab.id)}
                className={`relative h-10 px-3 inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${
                  isActive ? 'text-white' : 'text-slate-400'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
                {isActive && (
                  <span className="absolute bottom-0 left-2 right-2 h-0.5 bg-emerald-400 rounded-full" />
                )}
              </button>
            );
          })}
        </div>
      </nav>
    </header>
  );
}
