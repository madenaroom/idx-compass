import { useEffect, useMemo, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import type { ChartTimeframe, Language } from '../types/idx';
import type { TranslationDict } from '../i18n/translations';

interface TradingViewWidgetProps {
  ticker: string;
  timeframe: ChartTimeframe;
  language: Language;
  t: TranslationDict;
  fullView?: boolean;
}

export function TradingViewWidget({
  ticker,
  timeframe,
  language,
  t,
  fullView = false,
}: TradingViewWidgetProps) {
  const [loadError, setLoadError] = useState(false);

  const tvSymbol = `IDX:${ticker}`;
  const tvLocale = language === 'id' ? 'id' : 'en';
  const externalUrl = `https://www.tradingview.com/chart/?symbol=${encodeURIComponent(tvSymbol)}`;

  const iframeSrc = useMemo(() => {
    const config = {
      autosize: true,
      symbol: tvSymbol,
      interval: timeframe,
      timezone: 'Asia/Jakarta',
      theme: 'dark',
      style: '1',
      locale: tvLocale,
      backgroundColor: 'rgba(18, 23, 33, 1)',
      gridColor: 'rgba(255, 255, 255, 0.05)',
      hide_top_toolbar: false,
      hide_legend: false,
      allow_symbol_change: false,
      save_image: false,
      calendar: false,
      hide_volume: false,
      studies: ['RSI@tv-basicstudies', 'MASimple@tv-basicstudies'],
      support_host: 'https://www.tradingview.com',
    };
    return `https://www.tradingview-widget.com/embed-widget/advanced-chart/?locale=${encodeURIComponent(
      tvLocale
    )}#${encodeURIComponent(JSON.stringify(config))}`;
  }, [tvSymbol, timeframe, tvLocale]);

  useEffect(() => {
    setLoadError(false);
  }, [iframeSrc]);

  return (
    <div
      className={`relative w-full overflow-hidden bg-[#121721] border border-white/[0.08] ${
        fullView ? 'h-[calc(100vh-52px)] rounded-none border-x-0 border-b-0' : 'h-[480px] sm:h-[560px] rounded-xl'
      }`}
      data-testid="tradingview-chart-container"
      data-symbol={tvSymbol}
      data-locale={tvLocale}
      data-interval={timeframe}
    >
      {!loadError && (
        <iframe
          key={iframeSrc}
          src={iframeSrc}
          title={`TradingView ${tvSymbol} (${timeframe})`}
          className="w-full h-full border-0 block"
          sandbox="allow-scripts allow-same-origin allow-popups allow-forms"
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setLoadError(true)}
        />
      )}

      {loadError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-[#121721]">
          <h3 className="font-display text-base font-semibold text-white">
            {t.tvFallbackTitle}
          </h3>
          <p className="text-sm text-slate-400 mt-1.5 max-w-sm">
            {t.tvFallbackDesc}
          </p>
          <a
            href={externalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-medium hover:bg-emerald-500/25 transition-colors"
          >
            <span>{t.tvOpenExternal}</span>
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
        </div>
      )}
    </div>
  );
}
