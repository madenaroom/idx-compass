import { useCallback, useEffect, useRef, useState } from 'react';
import type { ExperienceLevel, Language, MainTab } from './types/idx';
import { TRANSLATIONS } from './i18n/translations';
import { TopHeader } from './components/TopHeader';
import { WorkspaceStrip } from './components/WorkspaceStrip';
import { DisclaimerBanner } from './components/DisclaimerBanner';
import { LiveChartTab } from './components/LiveChartTab';
import { FundamentalsTab } from './components/FundamentalsTab';
import { TraderBrainsTab } from './components/TraderBrainsTab';
import { WatchlistTab } from './components/WatchlistTab';
import { CoachDrawer } from './components/CoachDrawer';
import { LotCalculatorDrawer } from './components/LotCalculatorDrawer';
import { OfflineIndicator } from './components/OfflineIndicator';

const LANG_STORAGE_KEY = 'idx_compass_lang_v1';
const TICKER_STORAGE_KEY = 'idx_compass_ticker_v1';
const WATCHLIST_STORAGE_KEY = 'idx_compass_watchlist_v1';
const LEVEL_STORAGE_KEY = 'idx_compass_level_v1';

const DEFAULT_WATCHLIST = ['BBCA', 'BBRI', 'BMRI', 'TLKM', 'ASII', 'ICBP', 'ADRO'];

function loadLanguage(): Language {
  try {
    return window.localStorage.getItem(LANG_STORAGE_KEY) === 'id' ? 'id' : 'en';
  } catch {
    return 'en';
  }
}

function loadLevel(): ExperienceLevel {
  try {
    const saved = window.localStorage.getItem(LEVEL_STORAGE_KEY);
    if (saved === 'beginner' || saved === 'intermediate' || saved === 'expert') return saved;
  } catch {
    // Ignore storage error
  }
  return 'beginner';
}

function loadTicker(): string {
  try {
    const saved = window.localStorage.getItem(TICKER_STORAGE_KEY);
    return saved && /^[A-Z]{3,5}$/.test(saved) ? saved : 'BBCA';
  } catch {
    return 'BBCA';
  }
}

function loadWatchlist(): string[] {
  try {
    const raw = window.localStorage.getItem(WATCHLIST_STORAGE_KEY);
    if (!raw) return DEFAULT_WATCHLIST;
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_WATCHLIST;
    const cleaned = parsed
      .map((s) => String(s || '').trim().toUpperCase())
      .filter((s) => /^[A-Z]{3,5}$/.test(s));
    return cleaned.length > 0 ? Array.from(new Set(cleaned)) : [];
  } catch {
    return DEFAULT_WATCHLIST;
  }
}

export default function App() {
  const [language, setLanguage] = useState<Language>(() => loadLanguage());
  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevel>(() => loadLevel());
  const [activeTicker, setActiveTicker] = useState<string>(() => loadTicker());
  const [activeTab, setActiveTab] = useState<MainTab>('chart');
  const [watchlist, setWatchlist] = useState<string[]>(() => loadWatchlist());

  const [coachOpen, setCoachOpen] = useState(false);
  const [lotCalcOpen, setLotCalcOpen] = useState(false);
  const [fullView, setFullView] = useState(false);
  const [requestedTopic, setRequestedTopic] = useState<string | null>(null);
  const [ohlcvMeta, setOhlcvMeta] = useState<{ lastPrice: number | null; atr14: number | null }>({
    lastPrice: null,
    atr14: null,
  });

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const t = TRANSLATIONS[language];

  useEffect(() => {
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, language);
    } catch {
      // Ignore storage quota
    }
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    try {
      window.localStorage.setItem(LEVEL_STORAGE_KEY, experienceLevel);
    } catch {
      // Ignore storage quota
    }
  }, [experienceLevel]);

  useEffect(() => {
    try {
      window.localStorage.setItem(TICKER_STORAGE_KEY, activeTicker);
    } catch {
      // Ignore storage quota
    }
  }, [activeTicker]);

  useEffect(() => {
    try {
      window.localStorage.setItem(WATCHLIST_STORAGE_KEY, JSON.stringify(watchlist));
    } catch {
      // Ignore storage quota
    }
  }, [watchlist]);

  // Global keyboard shortcuts: / Search, F Full View, Esc Close overlays, 1-4 Switch tabs
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (e.key === 'Escape') {
        if (lotCalcOpen) setLotCalcOpen(false);
        else if (coachOpen) setCoachOpen(false);
        else if (fullView) setFullView(false);
        return;
      }

      if (isTyping || e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === '/') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key.toLowerCase() === 'f' && activeTab === 'chart') {
        e.preventDefault();
        setFullView((prev) => !prev);
      } else if (e.key === '1') {
        setFullView(false);
        setActiveTab('chart');
      } else if (e.key === '2') {
        setFullView(false);
        setActiveTab('watchlist');
      } else if (e.key === '3') {
        setFullView(false);
        setActiveTab('fundamentals');
      } else if (e.key === '4') {
        setFullView(false);
        setActiveTab('brains');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTab, fullView, coachOpen, lotCalcOpen]);

  const handleAskCoach = useCallback((topicPrompt: string) => {
    setRequestedTopic(topicPrompt);
    setCoachOpen(true);
  }, []);

  const handleOhlcvMeta = useCallback((meta: { lastPrice: number | null; atr14: number | null }) => {
    setOhlcvMeta(meta);
  }, []);

  const handleAddWatchlist = (symbol: string) => {
    const up = symbol.toUpperCase();
    setWatchlist((prev) => (prev.includes(up) ? prev : [...prev, up]));
  };

  const handleRemoveWatchlist = (symbol: string) => {
    const up = symbol.toUpperCase();
    setWatchlist((prev) => prev.filter((s) => s !== up));
  };

  const handleToggleWatchlist = (symbol: string) => {
    if (watchlist.includes(symbol)) {
      handleRemoveWatchlist(symbol);
    } else {
      handleAddWatchlist(symbol);
    }
  };

  const handleSelectTab = (tab: MainTab) => {
    setFullView(false);
    setActiveTab(tab);
  };

  const handleInspectStock = (symbol: string, targetTab: MainTab) => {
    setActiveTicker(symbol);
    setFullView(false);
    setActiveTab(targetTab);
  };

  return (
    <div className="min-h-screen bg-[#0B0E14] text-slate-100 flex flex-col">
      <TopHeader
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        onToggleCoach={() => setCoachOpen((prev) => !prev)}
        coachOpen={coachOpen}
        watchlistCount={watchlist.length}
        t={t}
      />

      <WorkspaceStrip
        activeTicker={activeTicker}
        onSelectTicker={setActiveTicker}
        isInWatchlist={watchlist.includes(activeTicker)}
        onToggleWatchlist={handleToggleWatchlist}
        language={language}
        onChangeLanguage={setLanguage}
        experienceLevel={experienceLevel}
        onChangeExperienceLevel={setExperienceLevel}
        onOpenLotCalc={() => setLotCalcOpen(true)}
        searchInputRef={searchInputRef}
        t={t}
      />

      <DisclaimerBanner t={t} showShortcuts={experienceLevel === 'expert'} />

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-5 sm:py-6">
        {activeTab === 'chart' && (
          <LiveChartTab
            ticker={activeTicker}
            language={language}
            experienceLevel={experienceLevel}
            fullView={fullView}
            onToggleFullView={setFullView}
            onOhlcvMeta={handleOhlcvMeta}
            t={t}
            onAskCoach={handleAskCoach}
          />
        )}

        {activeTab === 'watchlist' && (
          <WatchlistTab
            symbols={watchlist}
            language={language}
            experienceLevel={experienceLevel}
            onAddSymbol={handleAddWatchlist}
            onRemoveSymbol={handleRemoveWatchlist}
            onReplaceSymbols={setWatchlist}
            onResetDefaults={() => setWatchlist(DEFAULT_WATCHLIST)}
            onInspectStock={handleInspectStock}
            t={t}
          />
        )}

        {activeTab === 'fundamentals' && (
          <FundamentalsTab
            ticker={activeTicker}
            language={language}
            t={t}
            onAskCoach={handleAskCoach}
          />
        )}

        {activeTab === 'brains' && (
          <TraderBrainsTab
            ticker={activeTicker}
            language={language}
            experienceLevel={experienceLevel}
            t={t}
          />
        )}
      </main>

      <footer className="border-t border-white/[0.06] py-4 mt-8">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-slate-500">
          <span>{t.marketHoursLabel}</span>
          <span>{t.verifyPriceNotice}</span>
        </div>
      </footer>

      <CoachDrawer
        open={coachOpen}
        onClose={() => setCoachOpen(false)}
        ticker={activeTicker}
        language={language}
        experienceLevel={experienceLevel}
        t={t}
        requestedTopic={requestedTopic}
        onClearRequestedTopic={() => setRequestedTopic(null)}
      />

      <LotCalculatorDrawer
        open={lotCalcOpen}
        onClose={() => setLotCalcOpen(false)}
        activeSymbol={activeTicker}
        lastPrice={ohlcvMeta.lastPrice}
        atr14={ohlcvMeta.atr14}
        experienceLevel={experienceLevel}
        t={t}
      />

      <OfflineIndicator t={t} />
    </div>
  );
}
