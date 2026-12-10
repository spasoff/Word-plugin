export type Lang = 'bg' | 'en';

/** What the selected text is. Each kind maps to one ribbon button. */
export type Kind =
  | 'number'      // Число: 125,50 -> сто двадесет и пет цяло и петдесет стотни
  | 'percent'     // %
  | 'eur' | 'bgn' | 'usd'
  | 'meter' | 'sqm' | 'cubic' | 'decare'
  | 'date'        // 12.03.2025
  | 'time'        // 14:30
  | 'fraction'    // 3/4 -> три четвърти
  | 'fractionOver'// 3/4 -> три върху четири
  | 'id'          // 68134.4082.125, groups read as numbers
  | 'idDigits';   // 68134.4082.125, digit by digit

export const KINDS: Kind[] = [
  'number', 'percent', 'eur', 'bgn', 'usd', 'meter', 'sqm', 'cubic', 'decare',
  'date', 'time', 'fraction', 'fractionOver', 'id', 'idDigits',
];

/** Noun forms used after a number. */
export interface Noun {
  one: string;   // after exactly 1
  many: string;  // after any other number, and after decimals
}
