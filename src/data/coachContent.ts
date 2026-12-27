import type { BrainId, MistakeTag } from '../types/idx';

export interface CoachTopicDef {
  id: string;
  group: 'indicators' | 'idx_mechanics' | 'stockbit_orders' | 'ratios';
  labelKey: string;
  promptTerm: string;
}

export const COACH_TOPICS: CoachTopicDef[] = [
  { id: 'rsi', group: 'indicators', labelKey: 'topicRsi', promptTerm: 'RSI (Relative Strength Index)' },
  { id: 'ma', group: 'indicators', labelKey: 'topicMa', promptTerm: 'Moving Averages (MA20 / MA50 / MA200)' },
  { id: 'volume', group: 'indicators', labelKey: 'topicVolume', promptTerm: 'Volume & Breakout Confirmation' },
  { id: 'foreign_flow', group: 'idx_mechanics', labelKey: 'topicForeignFlow', promptTerm: 'Foreign Flow (Net Buy / Net Sell Asing)' },
  { id: 'bandarmology', group: 'idx_mechanics', labelKey: 'topicBandarmology', promptTerm: 'Bandarmology & Broker Summary' },
  { id: 'ara_arb', group: 'idx_mechanics', labelKey: 'topicAraArb', promptTerm: 'IDX Auto Rejection (ARA & ARB)' },
  { id: 'limit_order', group: 'stockbit_orders', labelKey: 'topicLimitOrder', promptTerm: 'Stockbit Limit Order' },
  { id: 'market_order', group: 'stockbit_orders', labelKey: 'topicMarketOrder', promptTerm: 'Stockbit Market Order' },
  { id: 'trailing_stop', group: 'stockbit_orders', labelKey: 'topicTrailingStop', promptTerm: 'Stockbit Trailing Stop / Auto Order' },
  { id: 'pe_pbv', group: 'ratios', labelKey: 'topicPePbv', promptTerm: 'P/E Ratio & P/BV (Price to Book Value)' },
  { id: 'roe_der', group: 'ratios', labelKey: 'topicRoeDer', promptTerm: 'ROE & DER (Debt-to-Equity Ratio)' },
];

export const CHECKLIST_ITEM_IDS = [
  'order_book',
  'corporate_actions',
  'entry_target_sl',
  'risk_limit',
  'virtual_practice',
] as const;

export const MISTAKE_TAGS: MistakeTag[] = [
  'followed_plan',
  'skipped_wisely',
  'fomo',
  'revenge_trade',
  'news_chasing',
  'moved_stop_loss',
  'oversized_lot',
];

export interface BrainCardMeta {
  id: BrainId;
  badge: string;
  accentClass: string;
}

export const BRAIN_META: BrainCardMeta[] = [
  { id: 'brain_a', badge: 'A', accentClass: 'text-emerald-300 bg-emerald-500/12 border-emerald-500/25' },
  { id: 'brain_b', badge: 'B', accentClass: 'text-sky-300 bg-sky-500/12 border-sky-500/25' },
  { id: 'brain_c', badge: 'C', accentClass: 'text-amber-300 bg-amber-500/12 border-amber-500/25' },
];
