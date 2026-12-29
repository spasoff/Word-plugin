export type Lang = 'bg' | 'en';

/** What the selected text is. Each kind maps to one ribbon button. */
export type Kind =
  | 'number'      // Число: 125,50 -> сто двадесет и пет цяло и петдесет стотни; 13, 14 -> списък; 42А
  | 'ordinal'     // Поредно: 13 -> тринадесети, III -> трети, 42А -> четиридесет и втори-„А“
  | 'percent'     // %
  | 'eur' | 'bgn' | 'usd'
  | 'meter' | 'sqm' | 'cubic' | 'decare' | 'hectare' | 'kilogram' | 'ton'
  | 'date'        // 12.03.2025
  | 'time'        // 14:30
  | 'fraction'    // 3/4 -> три четвърти
  | 'fractionOver'// 3/4 -> три върху четири
  | 'id'          // 68134.4082.125, groups read as numbers
  | 'idDigits';   // 68134.4082.125, digit by digit

export const KINDS: Kind[] = [
  'number', 'ordinal', 'percent', 'eur', 'bgn', 'usd', 'meter', 'sqm', 'cubic', 'decare', 'hectare', 'kilogram', 'ton',
  'date', 'time', 'fraction', 'fractionOver', 'id', 'idDigits',
];

/** Where a sign such as "€" or "%" goes relative to the number. */
export type SignPosition = 'before' | 'after';
export const SIGN_POSITIONS: SignPosition[] = ['before', 'after'];

/** Noun forms used after a number. */
export interface Noun {
  one: string;   // after exactly 1
  many: string;  // after any other number, and after decimals
}

/** Text to insert right after the selected number: "98,16" -> "98,16 (деветдесет и осем …)". */
export function bracketed(words: string): string {
  return ` (${words})`;
}
