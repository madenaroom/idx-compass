import React from 'react';
import { Cpu, Calculator } from 'lucide-react';
import type { DataSourceMode } from '../types/idx';
import type { TranslationDict } from '../i18n/translations';

interface SourceModeBadgeProps {
  mode: DataSourceMode;
  t: TranslationDict;
  className?: string;
}

export const SourceModeBadge: React.FC<SourceModeBadgeProps> = ({ mode, t, className = '' }) => {
  const isAi = mode === 'ai';
  return (
    <span
      title={isAi ? t.sourceModeTooltipAi : t.sourceModeTooltipFallback}
      className={`inline-flex items-center gap-1.5 text-[11px] font-medium whitespace-nowrap ${
        isAi ? 'text-emerald-300' : 'text-slate-400'
      } ${className}`}
    >
      {isAi ? (
        <Cpu className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
      ) : (
        <Calculator className="w-3.5 h-3.5 text-slate-500 shrink-0" />
      )}
      <span>{isAi ? t.sourceModeAi : t.sourceModeFallback}</span>
    </span>
  );
};
