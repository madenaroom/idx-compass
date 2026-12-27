import { AlertCircle } from 'lucide-react';
import type { TranslationDict } from '../i18n/translations';

interface DisclaimerBannerProps {
  t: TranslationDict;
  showShortcuts?: boolean;
}

export function DisclaimerBanner({ t, showShortcuts = false }: DisclaimerBannerProps) {
  return (
    <div className="bg-[#0B0E14] border-b border-white/[0.05]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-1.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[11px] text-slate-400">
        <p className="flex items-center gap-1.5 min-w-0 leading-snug">
          <AlertCircle className="w-3.5 h-3.5 text-amber-400/80 shrink-0" aria-hidden="true" />
          <span className="truncate sm:whitespace-normal">
            <strong className="font-medium text-amber-200/90">{t.disclaimerLabel}:</strong>{' '}
            {t.disclaimerText}
          </span>
        </p>
        {showShortcuts && (
          <span className="hidden xl:inline text-[11px] text-slate-500 whitespace-nowrap">
            {t.shortcutHint}
          </span>
        )}
      </div>
    </div>
  );
}
