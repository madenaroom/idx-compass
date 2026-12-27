import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDownRight,
  ArrowUpDown,
  ArrowUpRight,
  BarChart3,
  Brain,
  CandlestickChart,
  Download,
  Eye,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  ExperienceLevel,
  Language,
  MainTab,
  WatchlistResponse,
  WatchlistStockItem,
} from '../types/idx';
import { formatTemplate, type TranslationDict } from '../i18n/translations';
import { formatIdr, normalizeIdxTicker } from '../utils/idxMath';
import { getLocalizedApiError, isAbortError, postJson } from '../utils/api';
import { loadStringRecord } from '../utils/storage';

const TARGETS_STORAGE_KEY = 'idx_compass_wl_targets_v1';

type SortKey = 'symbol' | 'changePct' | 'peRatio' | 'pbv' | 'roe' | 'dividendYield' | 'rsi14' | 'marketCap';
type FilterMode = 'all' | 'oversold' | 'overbought' | 'above_ma200' | 'high_yield';

interface WatchlistTabProps {
  symbols: string[];
  language: Language;
  experienceLevel: ExperienceLevel;
  onAddSymbol: (symbol: string) => void;
  onRemoveSymbol: (symbol: string) => void;
  onReplaceSymbols: (symbols: string[]) => void;
  onResetDefaults: () => void;
  onInspectStock: (symbol: string, targetTab: MainTab) => void;
  t: TranslationDict;
}

function MiniSparkline({ values, ariaLabel }: { values: number[]; ariaLabel: string }) {
  if (values.length < 2) {
    return <span className="text-[11px] text-slate-600 font-mono">—</span>;
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const width = 88;
  const height = 28;
  const points = values
    .map((val, i) => {
      const x = (i / (values.length - 1)) * width;
      const y = height - 3 - ((val - min) / span) * (height - 6);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  // Color sparkline strictly by 20-day slope (last vs first close), not single-day change
  const slopePositive = values[values.length - 1] >= values[0];
  const stroke = slopePositive ? '#34D399' : '#FB7185';
  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="overflow-visible shrink-0"
      role="img"
      aria-label={ariaLabel}
    >
      <polyline
        fill="none"
        stroke={stroke}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
    </svg>
  );
}

export function WatchlistTab({
  symbols,
  language,
  experienceLevel,
  onAddSymbol,
  onRemoveSymbol,
  onReplaceSymbols,
  onResetDefaults,
  onInspectStock,
  t,
}: WatchlistTabProps) {
  const [inputCode, setInputCode] = useState('');
  const [inputError, setInputError] = useState<string | null>(null);
  const [ioStatus, setIoStatus] = useState<string | null>(null);
  const [searchFilter, setSearchFilter] = useState('');
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [sortKey, setSortKey] = useState<SortKey>('changePct');
  const [sortAsc, setSortAsc] = useState(false);

  const [items, setItems] = useState<WatchlistStockItem[]>([]);
  const [missingSymbols, setMissingSymbols] = useState<string[]>([]);
  const [fetchedAt, setFetchedAt] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [targets, setTargets] = useState<Record<string, string>>(() =>
    loadStringRecord(TARGETS_STORAGE_KEY)
  );
  const abortRef = useRef<AbortController | null>(null);
  const importRef = useRef<HTMLInputElement | null>(null);

  const showTargetDist = experienceLevel === 'intermediate' || experienceLevel === 'expert';
  const showExportImport = experienceLevel === 'expert';

  useEffect(() => {
    try {
      window.localStorage.setItem(TARGETS_STORAGE_KEY, JSON.stringify(targets));
    } catch {
      // Ignore storage quota
    }
  }, [targets]);

  const fetchWatchlist = useCallback(
    async (list: string[]) => {
      abortRef.current?.abort();
      if (list.length === 0) {
        setItems([]);
        setMissingSymbols([]);
        return;
      }
      const controller = new AbortController();
      abortRef.current = controller;
      setLoading(true);
      setError(null);
      try {
        const res = await postJson<WatchlistResponse>(
          '/api/watchlist',
          { symbols: list },
          { signal: controller.signal }
        );
        if (controller.signal.aborted) return;
        setItems(res.items);
        setMissingSymbols(res.missingSymbols || []);
        setFetchedAt(res.fetchedAt);
      } catch (err) {
        if (isAbortError(err)) return;
        setError(getLocalizedApiError(err, t));
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    },
    [t]
  );

  useEffect(() => {
    void fetchWatchlist(symbols);
    return () => {
      abortRef.current?.abort();
    };
  }, [symbols, fetchWatchlist]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const norm = normalizeIdxTicker(inputCode);
    if (!norm.isValid) {
      setInputError(t.searchInvalid);
      return;
    }
    if (symbols.includes(norm.symbol)) {
      setInputError(t.wlAlreadyAdded);
      return;
    }
    setInputError(null);
    onAddSymbol(norm.symbol);
    setInputCode('');
  };

  const handleExport = () => {
    const payload = JSON.stringify({ symbols, targets }, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'idx-compass-watchlist.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ''));
        if (!parsed || !Array.isArray(parsed.symbols)) {
          setIoStatus(t.importInvalid);
          return;
        }
        const cleanedSymbols = parsed.symbols
          .map((s: unknown) => normalizeIdxTicker(String(s || '')))
          .filter((n: ReturnType<typeof normalizeIdxTicker>) => n.isValid)
          .map((n: ReturnType<typeof normalizeIdxTicker>) => n.symbol);
        const unique = Array.from(new Set(cleanedSymbols)) as string[];
        if (unique.length === 0) {
          setIoStatus(t.importInvalid);
          return;
        }
        onReplaceSymbols(unique);
        if (parsed.targets && typeof parsed.targets === 'object' && !Array.isArray(parsed.targets)) {
          const cleanTargets: Record<string, string> = {};
          for (const [k, v] of Object.entries(parsed.targets)) {
            if (typeof v === 'string' && /^\d{0,9}$/.test(v.trim())) {
              cleanTargets[k.toUpperCase()] = v.trim();
            }
          }
          setTargets(cleanTargets);
        }
        setIoStatus(t.importSuccess);
      } catch {
        setIoStatus(t.importInvalid);
      }
    };
    reader.readAsText(file);
  };

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortAsc((prev) => !prev);
    } else {
      setSortKey(key);
      setSortAsc(key === 'symbol' || key === 'peRatio' || key === 'pbv');
    }
  };

  const stats = useMemo(() => {
    const advancing = items.filter((i) => (i.changePct ?? 0) > 0).length;
    const declining = items.filter((i) => (i.changePct ?? 0) < 0).length;
    const yields = items.map((i) => i.dividendYield).filter((v): v is number => v !== null && Number.isFinite(v));
    const avgYield = yields.length ? yields.reduce((a, b) => a + b, 0) / yields.length : null;
    return { advancing, declining, avgYield };
  }, [items]);

  const visibleItems = useMemo(() => {
    const q = searchFilter.trim().toLowerCase();
    const filtered = items.filter((item) => {
      if (q && !item.symbol.toLowerCase().includes(q) && !item.companyName.toLowerCase().includes(q) && !item.sector.toLowerCase().includes(q)) {
        return false;
      }
      if (filterMode === 'oversold') return item.rsi14 !== null && item.rsi14 < 35;
      if (filterMode === 'overbought') return item.rsi14 !== null && item.rsi14 > 65;
      if (filterMode === 'above_ma200') return item.close !== null && item.sma200 !== null && item.close >= item.sma200;
      if (filterMode === 'high_yield') return item.dividendYield !== null && item.dividendYield >= 5;
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortKey === 'symbol') {
        return sortAsc ? a.symbol.localeCompare(b.symbol) : b.symbol.localeCompare(a.symbol);
      }
      const av = a[sortKey];
      const bv = b[sortKey];
      if (av === null && bv === null) return 0;
      if (av === null) return 1;
      if (bv === null) return -1;
      return sortAsc ? av - bv : bv - av;
    });
  }, [items, searchFilter, filterMode, sortKey, sortAsc]);

  const quickAddPool = ['ANTM', 'PTBA', 'UNVR', 'GOTO', 'BRIS', 'KLBF', 'INDF'].filter(
    (s) => !symbols.includes(s)
  );

  return (
    <div className="space-y-5">
      {/* Header + Add Form */}
      <div className="rounded-xl bg-[#121721] border border-white/[0.08] p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div>
            <h1 className="font-display text-lg font-semibold text-white flex items-center gap-2">
              <Eye className="w-5 h-5 text-emerald-400" aria-hidden="true" />
              <span>{t.wlTitle}</span>
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">{t.wlSubtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {showExportImport && (
              <>
                <button
                  type="button"
                  onClick={handleExport}
                  className="h-9 px-3 rounded-lg bg-[#0B0E14] border border-white/[0.1] hover:border-slate-500 text-xs text-slate-300 hover:text-white inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  {t.exportJsonBtn}
                </button>
                <input
                  ref={importRef}
                  type="file"
                  accept="application/json"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleImport(file);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => importRef.current?.click()}
                  className="h-9 px-3 rounded-lg bg-[#0B0E14] border border-white/[0.1] hover:border-slate-500 text-xs text-slate-300 hover:text-white inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  {t.importJsonBtn}
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => void fetchWatchlist(symbols)}
              disabled={loading || symbols.length === 0}
              className="h-9 px-3.5 rounded-lg bg-white/[0.07] hover:bg-white/[0.12] disabled:opacity-50 text-xs font-medium text-slate-100 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>{t.wlRefreshBtn}</span>
            </button>
            <button
              type="button"
              onClick={onResetDefaults}
              className="h-9 px-3 rounded-lg text-xs text-slate-400 hover:text-slate-100 transition-colors cursor-pointer"
            >
              {t.wlResetDefaults}
            </button>
          </div>
        </div>

        {ioStatus && <p className="text-xs text-emerald-300">{ioStatus}</p>}

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-3 border-t border-white/[0.06] text-xs">
          <div>
            <div className="text-slate-400">{t.wlSummaryCount}</div>
            <div className="font-mono tabular-nums text-lg font-semibold text-white mt-0.5">
              {symbols.length}
            </div>
          </div>
          <div>
            <div className="text-slate-400">{t.wlSummaryUp}</div>
            <div className="font-mono tabular-nums text-lg font-semibold text-emerald-400 mt-0.5">
              {stats.advancing}
            </div>
          </div>
          <div>
            <div className="text-slate-400">{t.wlSummaryDown}</div>
            <div className="font-mono tabular-nums text-lg font-semibold text-rose-400 mt-0.5">
              {stats.declining}
            </div>
          </div>
          <div>
            <div className="text-slate-400">{t.wlSummaryAvgYield}</div>
            <div className="font-mono tabular-nums text-lg font-semibold text-sky-300 mt-0.5">
              {stats.avgYield !== null ? `${stats.avgYield.toFixed(2)}%` : '—'}
            </div>
          </div>
        </div>

        {/* Add Stock Form + Quick Add */}
        <div className="pt-3 border-t border-white/[0.06] flex flex-col lg:flex-row lg:items-center gap-3 justify-between">
          <form onSubmit={handleAdd} className="flex items-center gap-2 max-w-sm w-full">
            <input
              type="text"
              value={inputCode}
              onChange={(e) => {
                setInputCode(e.target.value);
                setInputError(null);
              }}
              aria-label={t.wlAddPlaceholder}
              placeholder={t.wlAddPlaceholder}
              className="flex-1 h-9 px-3 rounded-lg bg-[#0B0E14] border border-white/[0.1] font-mono text-xs text-white placeholder:text-slate-500 placeholder:font-sans focus:outline-none focus:border-emerald-500/60"
            />
            <button
              type="submit"
              className="h-9 px-3.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#0B0E14] text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.wlAddBtn}</span>
            </button>
          </form>

          {quickAddPool.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
              <span className="text-slate-500">{t.wlQuickAddLabel}</span>
              {quickAddPool.slice(0, 6).map((sym) => (
                <button
                  key={sym}
                  type="button"
                  onClick={() => onAddSymbol(sym)}
                  className="font-mono text-sky-400 hover:text-sky-300 transition-colors cursor-pointer"
                >
                  +{sym}
                </button>
              ))}
            </div>
          )}
        </div>

        {inputError && <p className="text-xs text-rose-300" role="alert">{inputError}</p>}
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={t.wlTitle}>
          {(
            [
              { id: 'all', label: t.wlFilterAll },
              { id: 'above_ma200', label: t.wlFilterAboveMa200 },
              { id: 'high_yield', label: t.wlFilterHighYield },
              { id: 'oversold', label: t.wlFilterOversold },
              { id: 'overbought', label: t.wlFilterOverbought },
            ] as Array<{ id: FilterMode; label: string }>
          ).map((f) => {
            const active = filterMode === f.id;
            return (
              <button
                key={f.id}
                type="button"
                aria-pressed={active}
                onClick={() => setFilterMode(f.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-emerald-500 text-[#0B0E14] font-semibold'
                    : 'bg-[#121721] border border-white/[0.08] text-slate-300 hover:text-white'
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>

        <div className="relative w-full md:w-64">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
          <input
            type="text"
            value={searchFilter}
            onChange={(e) => setSearchFilter(e.target.value)}
            aria-label={t.wlSearchFilter}
            placeholder={t.wlSearchFilter}
            className="w-full h-9 pl-8 pr-3 rounded-lg bg-[#121721] border border-white/[0.08] text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500/60"
          />
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="rounded-xl bg-rose-950/35 border border-rose-500/30 p-4 text-xs text-rose-200 flex items-center justify-between gap-3" role="alert">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => void fetchWatchlist(symbols)}
            className="px-3 py-1.5 rounded-md bg-rose-500/20 hover:bg-rose-500/30 text-rose-100 font-medium cursor-pointer"
          >
            {t.retryBtn}
          </button>
        </div>
      )}

      {missingSymbols.length > 0 && (
        <p className="text-xs text-amber-300/90">
          {t.wlMissingNote} <span className="font-mono">{missingSymbols.join(', ')}</span>
        </p>
      )}

      {/* Main Watchlist Table */}
      <div className="rounded-xl bg-[#121721] border border-white/[0.08] overflow-hidden">
        {symbols.length === 0 ? (
          <div className="py-16 px-6 text-center">
            <Eye className="w-8 h-8 text-slate-500 mx-auto mb-3" aria-hidden="true" />
            <h2 className="font-display text-base font-semibold text-white">{t.wlEmptyTitle}</h2>
            <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">{t.wlEmptyDesc}</p>
          </div>
        ) : loading && items.length === 0 ? (
          <div className="p-5 space-y-3 animate-pulse" aria-live="polite">
            {Array.from({ length: Math.min(symbols.length, 6) }).map((_, i) => (
              <div key={i} className="h-12 bg-white/[0.04] rounded-lg" />
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[1040px]">
              <thead>
                <tr className="border-b border-white/[0.08] text-xs font-medium text-slate-400 bg-white/[0.02]">
                  <th className="py-3 px-4">
                    <button type="button" onClick={() => toggleSort('symbol')} className="inline-flex items-center gap-1 hover:text-white cursor-pointer">
                      {t.wlColStock}
                      <ArrowUpDown className="w-3 h-3 opacity-60" aria-hidden="true" />
                    </button>
                  </th>
                  <th className="py-3 px-3 text-right">{t.wlColPrice}</th>
                  <th className="py-3 px-3 text-right">
                    <button type="button" onClick={() => toggleSort('changePct')} className="inline-flex items-center gap-1 hover:text-white cursor-pointer">
                      {t.wlColChange}
                      <ArrowUpDown className="w-3 h-3 opacity-60" aria-hidden="true" />
                    </button>
                  </th>
                  <th className="py-3 px-3 text-center">{t.wlColTrend}</th>
                  <th className="py-3 px-3 text-right">
                    <button type="button" onClick={() => toggleSort('rsi14')} className="inline-flex items-center gap-1 hover:text-white cursor-pointer">
                      {t.wlColRsi}
                      <ArrowUpDown className="w-3 h-3 opacity-60" aria-hidden="true" />
                    </button>
                  </th>
                  <th className="py-3 px-3 text-right">
                    <button type="button" onClick={() => toggleSort('peRatio')} className="inline-flex items-center gap-1 hover:text-white cursor-pointer">
                      {t.wlColPe}
                      <ArrowUpDown className="w-3 h-3 opacity-60" aria-hidden="true" />
                    </button>
                  </th>
                  <th className="py-3 px-3 text-right">
                    <button type="button" onClick={() => toggleSort('pbv')} className="inline-flex items-center gap-1 hover:text-white cursor-pointer">
                      {t.wlColPbv}
                      <ArrowUpDown className="w-3 h-3 opacity-60" aria-hidden="true" />
                    </button>
                  </th>
                  <th className="py-3 px-3 text-right">
                    <button type="button" onClick={() => toggleSort('roe')} className="inline-flex items-center gap-1 hover:text-white cursor-pointer">
                      {t.wlColRoe}
                      <ArrowUpDown className="w-3 h-3 opacity-60" aria-hidden="true" />
                    </button>
                  </th>
                  <th className="py-3 px-3 text-right">
                    <button type="button" onClick={() => toggleSort('dividendYield')} className="inline-flex items-center gap-1 hover:text-white cursor-pointer">
                      {t.wlColYield}
                      <ArrowUpDown className="w-3 h-3 opacity-60" aria-hidden="true" />
                    </button>
                  </th>
                  <th className="py-3 px-3">{t.wlCol52w}</th>
                  <th className="py-3 px-3">{t.wlColTarget}</th>
                  <th className="py-3 px-4 text-right">{t.wlColActions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] text-xs">
                {visibleItems.map((item) => {
                  const isUp = (item.changePct ?? 0) >= 0;
                  const aboveMa200 =
                    item.close !== null && item.sma200 !== null ? item.close >= item.sma200 : null;
                  const rangePct =
                    item.close !== null &&
                    item.low52w !== null &&
                    item.high52w !== null &&
                    item.high52w > item.low52w
                      ? Math.max(0, Math.min(100, ((item.close - item.low52w) / (item.high52w - item.low52w)) * 100))
                      : null;
                  const targetNum = Number(targets[item.symbol] || '');
                  const hasTarget = Number.isFinite(targetNum) && targetNum > 0 && item.close !== null;
                  const targetHit = hasTarget && item.close! <= targetNum;
                  const targetDistPct = hasTarget
                    ? ((item.close! - targetNum) / targetNum) * 100
                    : null;

                  return (
                    <tr key={item.symbol} className="hover:bg-white/[0.025] transition-colors">
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => onInspectStock(item.symbol, 'chart')}
                          className="text-left group cursor-pointer"
                        >
                          <div className="font-mono font-semibold text-white group-hover:text-emerald-400 transition-colors">
                            {item.symbol}.JK
                          </div>
                          <div className="text-[11px] text-slate-400 truncate max-w-[175px]">
                            {item.companyName}
                          </div>
                        </button>
                      </td>

                      <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-white whitespace-nowrap">
                        {item.close !== null ? formatIdr(item.close) : '—'}
                      </td>

                      <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                        {item.changePct !== null ? (
                          <span className={`inline-flex items-center justify-end gap-0.5 font-medium ${isUp ? 'text-emerald-400' : 'text-rose-400'}`}>
                            {isUp ? (
                              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                            ) : (
                              <ArrowDownRight className="w-3.5 h-3.5" aria-hidden="true" />
                            )}
                            {isUp ? '+' : ''}
                            {item.changePct.toFixed(2)}%
                          </span>
                        ) : (
                          <span className="text-slate-500">—</span>
                        )}
                      </td>

                      <td className="py-3 px-3">
                        <div className="flex flex-col items-center gap-0.5">
                          <MiniSparkline
                            values={item.sparkline}
                            ariaLabel={formatTemplate(t.wlSparklineAria, { symbol: item.symbol })}
                          />
                          {aboveMa200 !== null && (
                            <span className={`text-[10px] ${aboveMa200 ? 'text-emerald-400/90' : 'text-amber-300/90'}`}>
                              {aboveMa200 ? t.wlAboveMa200 : t.wlBelowMa200}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className={`py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap ${
                        item.rsi14 === null
                          ? 'text-slate-500'
                          : item.rsi14 < 35
                            ? 'text-emerald-400 font-semibold'
                            : item.rsi14 > 65
                              ? 'text-rose-400 font-semibold'
                              : 'text-slate-200'
                      }`}>
                        {item.rsi14 !== null ? item.rsi14.toFixed(1) : '—'}
                      </td>

                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-200 whitespace-nowrap">
                        {item.peRatio !== null ? `${item.peRatio.toFixed(1)}x` : '—'}
                      </td>

                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-200 whitespace-nowrap">
                        {item.pbv !== null ? `${item.pbv.toFixed(2)}x` : '—'}
                      </td>

                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-200 whitespace-nowrap">
                        {item.roe !== null ? `${item.roe.toFixed(1)}%` : '—'}
                      </td>

                      <td className={`py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap ${
                        item.dividendYield !== null && item.dividendYield >= 5
                          ? 'text-sky-300 font-semibold'
                          : 'text-slate-200'
                      }`}>
                        {item.dividendYield !== null ? `${item.dividendYield.toFixed(2)}%` : '—'}
                      </td>

                      <td className="py-3 px-3 min-w-[115px]">
                        {rangePct !== null && item.low52w !== null && item.high52w !== null ? (
                          <div className="space-y-1">
                            <div className="h-1.5 rounded-full bg-white/[0.08] overflow-hidden relative">
                              <div
                                className="absolute top-0 bottom-0 left-0 bg-emerald-500/70 rounded-full"
                                style={{ width: `${rangePct}%` }}
                              />
                            </div>
                            <div className="flex justify-between text-[10px] font-mono tabular-nums text-slate-500">
                              <span>{item.low52w.toLocaleString('id-ID')}</span>
                              <span>{item.high52w.toLocaleString('id-ID')}</span>
                            </div>
                          </div>
                        ) : (
                          <span className="text-slate-500">—</span>
                        )}
                      </td>

                      <td className="py-3 px-3">
                        <div className="space-y-0.5">
                          <input
                            type="number"
                            min="50"
                            step="25"
                            value={targets[item.symbol] || ''}
                            onChange={(e) =>
                              setTargets((prev) => ({
                                ...prev,
                                [item.symbol]: e.target.value,
                              }))
                            }
                            aria-label={formatTemplate(t.wlTargetAria, { symbol: item.symbol })}
                            placeholder={t.wlSetTargetPlaceholder}
                            className={`w-24 h-7 px-2 rounded-md bg-[#0B0E14] border font-mono tabular-nums text-[11px] text-white placeholder:text-slate-600 placeholder:font-sans focus:outline-none ${
                              targetHit
                                ? 'border-emerald-400/70 text-emerald-300'
                                : 'border-white/[0.1] focus:border-sky-500/60'
                            }`}
                          />
                          {targetHit ? (
                            <div className="text-[10px] font-medium text-emerald-400">
                              {t.wlTargetHit}
                            </div>
                          ) : (
                            showTargetDist &&
                            targetDistPct !== null && (
                              <div className="text-[10px] font-mono tabular-nums text-slate-400">
                                {formatTemplate(
                                  targetDistPct < 0 ? t.wlTargetDistBelow : t.wlTargetDistAbove,
                                  { pct: Math.abs(targetDistPct).toFixed(1) }
                                )}
                              </div>
                            )
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onInspectStock(item.symbol, 'chart')}
                            title={t.wlOpenChart}
                            aria-label={`${t.wlOpenChart} ${item.symbol}`}
                            className="p-1.5 rounded-md text-slate-400 hover:text-emerald-300 hover:bg-white/[0.06] transition-colors cursor-pointer"
                          >
                            <CandlestickChart className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onInspectStock(item.symbol, 'fundamentals')}
                            title={t.wlOpenFund}
                            aria-label={`${t.wlOpenFund} ${item.symbol}`}
                            className="p-1.5 rounded-md text-slate-400 hover:text-sky-300 hover:bg-white/[0.06] transition-colors cursor-pointer"
                          >
                            <BarChart3 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onInspectStock(item.symbol, 'brains')}
                            title={t.wlOpenBrains}
                            aria-label={`${t.wlOpenBrains} ${item.symbol}`}
                            className="p-1.5 rounded-md text-slate-400 hover:text-amber-300 hover:bg-white/[0.06] transition-colors cursor-pointer"
                          >
                            <Brain className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemoveSymbol(item.symbol)}
                            title={t.wlRemove}
                            aria-label={`${t.wlRemove} ${item.symbol}`}
                            className="p-1.5 rounded-md text-slate-500 hover:text-rose-400 hover:bg-white/[0.06] transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {fetchedAt && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 font-mono">
          <span>
            {t.updatedAt}:{' '}
            {new Date(fetchedAt).toLocaleTimeString(language === 'id' ? 'id-ID' : 'en-GB', {
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
            })}
          </span>
          <span>TradingView IDX · Yahoo Finance</span>
        </div>
      )}
    </div>
  );
}
