import { kindFromUnit } from './cursor';
import type { Kind } from './types';

export type CurrencyKind = 'eur' | 'bgn' | 'usd';

/** What the add-in writes before the number when a currency format is applied. */
export type CurrencyPrefix = 'none' | 'sign' | 'code';
export const CURRENCY_PREFIXES: CurrencyPrefix[] = ['none', 'sign', 'code'];

/** The same for every language. A currency without a sign of its own (BGN) gets nothing for 'sign'. */
export const CURRENCIES: Record<CurrencyKind, { code: string; sign?: string }> = {
  eur: { code: 'EUR', sign: '€' },
  bgn: { code: 'BGN' },
  usd: { code: 'USD', sign: '$' },
};

export function isCurrency(kind: Kind): kind is CurrencyKind {
  return kind in CURRENCIES;
}

const NBSP = '\u00a0';
const MARKER = '€|\\$|EUR|USD|BGN';
const MARKER_BEFORE = new RegExp(`(?<![A-Za-z])(?:${MARKER})\\s*[-\\u2212]?\\s*$`, 'i');
const MARKER_AFTER = new RegExp(`^\\s*(?:${MARKER})(?![A-Za-z])`, 'i');

export interface AffixInput {
  kind: CurrencyKind;
  prefix: CurrencyPrefix;
  /** The currency name to write after the brackets ("евро", "лева"), or '' to write none. */
  name: string;
  /** The number as it stands in the document, e.g. "39 024,83" or "$1000". */
  number: string;
  /** Paragraph text before and after the number. */
  before: string;
  after: string;
}

/**
 * What to add around "number (words)": `prefix` goes right before the number, `suffix` right
 * after the closing bracket. Nothing is added twice: a sign or code already next to the number
 * ("$1000", "EUR 1000", "1000 USD") keeps the prefix away, and a currency already written after
 * the number ("39 024,83 евро", "2,02 лв.") keeps the name away. The user's own text is never removed.
 */
export function currencyAffixes(input: AffixInput): { prefix: string; suffix: string } {
  const { code, sign } = CURRENCIES[input.kind];
  const marked = /^\s*[$€]/.test(input.number) || MARKER_BEFORE.test(input.before) || MARKER_AFTER.test(input.after);
  let prefix = '';
  if (!marked && input.prefix === 'sign' && sign) prefix = sign;
  if (!marked && input.prefix === 'code') prefix = code + NBSP;

  const unit = kindFromUnit(input.after.trim());
  const named = unit !== null && isCurrency(unit);
  return { prefix, suffix: input.name && !named ? ` ${input.name}` : '' };
}
