import React, { useEffect, useState } from 'react';
import { Download, Monitor, Smartphone, X } from 'lucide-react';
import type { TranslationDict } from '../i18n/translations';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  t: TranslationDict;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ t }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    if (!showGuide) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowGuide(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showGuide]);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) return;
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        className="h-8 px-2.5 rounded-md bg-emerald-500/12 border border-emerald-500/35 hover:bg-emerald-500/20 text-xs font-medium text-emerald-300 hover:text-emerald-200 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
        title={t.pwaInstallTitle}
      >
        <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{t.pwaInstallButton}</span>
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-slate-950/75 backdrop-blur-[2px]"
            onClick={() => setShowGuide(false)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t.pwaInstallTitle}
            className="relative w-full max-w-md rounded-2xl bg-[#0b1120] border border-slate-800 shadow-2xl overflow-hidden"
          >
            <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-slate-800/80">
              <div className="flex items-center gap-3">
                <img
                  src="/pwa-192x192.png"
                  alt="IDX Compass"
                  className="w-10 h-10 rounded-xl border border-emerald-500/25 shrink-0"
                />
                <div>
                  <h2 className="text-sm font-semibold text-white">{t.pwaInstallTitle}</h2>
                  <p className="text-[11px] text-slate-400 mt-0.5">{t.pwaInstallSubtitle}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label={t.closeDrawer}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3 text-xs text-slate-300">
              <div className="rounded-lg bg-slate-900/80 border border-slate-800 p-3 space-y-1">
                <div className="flex items-center gap-2 font-medium text-white">
                  <Monitor className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
                  <span>{t.pwaDesktopTitle}</span>
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">{t.pwaDesktopSteps}</p>
              </div>

              <div className="rounded-lg bg-slate-900/80 border border-slate-800 p-3 space-y-1">
                <div className="flex items-center gap-2 font-medium text-white">
                  <Smartphone className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
                  <span>{isIOS ? t.pwaIosTitle : t.pwaAndroidTitle}</span>
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  {isIOS ? t.pwaIosSteps : t.pwaAndroidSteps}
                </p>
              </div>

              {!isIOS && (
                <div className="rounded-lg bg-slate-900/50 border border-slate-800/70 p-3 space-y-1">
                  <div className="flex items-center gap-2 font-medium text-slate-200">
                    <Smartphone className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                    <span>{t.pwaIosTitle}</span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">{t.pwaIosSteps}</p>
                </div>
              )}
            </div>

            <div className="flex justify-end px-5 py-3 border-t border-slate-800/80">
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="h-9 px-4 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-xs font-semibold text-slate-950 transition-colors cursor-pointer"
              >
                {t.levelBeginner === 'Beginner' ? 'Close' : 'Tutup'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
