import { ExternalLink } from 'lucide-react';
import type { GroundingSource } from '../types/idx';
import { isSafeHttpUrl } from '../utils/idxMath';

interface SourceLinksProps {
  sources: GroundingSource[];
  label: string;
  emptyLabel?: string;
}

export function SourceLinks({ sources, label, emptyLabel }: SourceLinksProps) {
  const safeSources = sources.filter((s) => isSafeHttpUrl(s.url));

  if (safeSources.length === 0) {
    if (!emptyLabel) return null;
    return (
      <p className="text-xs text-slate-500 mt-3">
        {emptyLabel}
      </p>
    );
  }

  return (
    <div className="pt-3 mt-4 border-t border-white/[0.06]">
      <div className="text-xs font-medium text-slate-400 mb-2">{label}</div>
      <div className="flex flex-wrap gap-x-4 gap-y-1.5">
        {safeSources.map((src) => (
          <a
            key={src.url}
            href={src.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs text-sky-400 hover:text-sky-300 underline-offset-2 hover:underline transition-colors max-w-[260px]"
          >
            <span className="truncate">{src.title}</span>
            <ExternalLink className="w-3 h-3 shrink-0 opacity-75" aria-hidden="true" />
          </a>
        ))}
      </div>
    </div>
  );
}
