import type { JournalEntry, MistakeTag, TradeOutcome } from '../types/idx';

const VALID_MISTAKE_TAGS = new Set<MistakeTag>([
  'followed_plan',
  'skipped_wisely',
  'fomo',
  'revenge_trade',
  'news_chasing',
  'moved_stop_loss',
  'oversized_lot',
]);

const VALID_TRADE_TYPES = new Set(['virtual', 'real', 'skipped']);
const VALID_OUTCOMES = new Set<TradeOutcome>(['win', 'loss', 'breakeven', 'open']);

export function isPlainObject(val: unknown): val is Record<string, unknown> {
  return val !== null && typeof val === 'object' && !Array.isArray(val);
}

export function loadBooleanRecord(key: string): Record<string, boolean> {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!isPlainObject(parsed)) return {};
    const clean: Record<string, boolean> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === 'boolean') {
        clean[k] = v;
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export function loadStringRecord(key: string): Record<string, string> {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!isPlainObject(parsed)) return {};
    const clean: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === 'string') {
        clean[k] = v;
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export function sanitizeJournalEntries(parsed: unknown): JournalEntry[] {
  if (!Array.isArray(parsed)) return [];
  const out: JournalEntry[] = [];
  for (const item of parsed) {
    if (!isPlainObject(item)) continue;
    const id = typeof item.id === 'string' && item.id.trim() ? item.id.trim() : '';
    const ticker = typeof item.ticker === 'string' && /^[A-Z]{3,5}$/.test(item.ticker.toUpperCase())
      ? item.ticker.toUpperCase()
      : '';
    const lesson = typeof item.lesson === 'string' ? item.lesson.trim() : '';
    const tag = VALID_MISTAKE_TAGS.has(item.tag as MistakeTag) ? (item.tag as MistakeTag) : null;
    const tradeType = VALID_TRADE_TYPES.has(String(item.tradeType))
      ? (item.tradeType as JournalEntry['tradeType'])
      : 'virtual';

    if (!id || !ticker || !lesson || !tag) continue;

    const outcome = VALID_OUTCOMES.has(item.outcome as TradeOutcome)
      ? (item.outcome as TradeOutcome)
      : undefined;
    const rMultiple =
      typeof item.rMultiple === 'number' && Number.isFinite(item.rMultiple)
        ? Math.max(-20, Math.min(50, item.rMultiple))
        : undefined;

    out.push({
      id,
      ticker,
      tradeType,
      tag,
      emotion: typeof item.emotion === 'string' ? item.emotion.trim().slice(0, 100) : '',
      lesson: lesson.slice(0, 1000),
      outcome,
      rMultiple,
      createdAt: typeof item.createdAt === 'string' ? item.createdAt.slice(0, 40) : '',
    });
  }
  return out.slice(0, 100);
}

export function loadJournalEntries(key: string): JournalEntry[] {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    return sanitizeJournalEntries(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}
