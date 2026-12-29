import { kindFromUnit } from './cursor';
import { SIGN_POSITIONS, type Kind, type SignPosition } from './types';

export type CurrencyKind = 'eur' | 'bgn' | 'usd';

/** What the add-in writes before the number when a currency format is applied. */
export type CurrencyPrefix = 'none' | 'sign' | 'code';
export const CURRENCY_PREFIXES: CurrencyPrefix[] = ['none', 'sign', 'code'];

/** Where that sign or code goes: "€100" / "100 €". */
export type CurrencyPosition = SignPosition;
export const CURRENCY_POSITIONS = SIGN_POSITIONS;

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
  /** Where the sign or code goes; before the number when left out. */
  position?: CurrencyPosition;
  /** The currency name to write after the brackets ("евро", "лева"), or '' to write none. */
  name: string;
  /** The number as it stands in the document, e.g. "39 024,83" or "$1000". */
  number: string;
  /** Paragraph text before and after the number. */
  before: string;
  after: string;
}

/**
 * What to add around "number (words)": `prefix` goes right before the number, `marker` right
 * after it (before the opening bracket) and `suffix` after the closing bracket. The sign or code
 * comes back as `prefix` or as `marker`, depending on `position`. Nothing is added twice: a sign or code already next to the number
 * ("$1000", "EUR 1000", "1000 USD") keeps the prefix away, and a currency already written after
 * the number ("39 024,83 евро", "2,02 лв.") keeps the name away. The user's own text is never removed.
 */
export function currencyAffixes(input: AffixInput): { prefix: string; marker: string; suffix: string } {
  const { code, sign } = CURRENCIES[input.kind];
  const marked = /^\s*[$€]/.test(input.number) || MARKER_BEFORE.test(input.before) || MARKER_AFTER.test(input.after);
  const symbol = marked ? undefined : input.prefix === 'sign' ? sign : input.prefix === 'code' ? code : undefined;
  let prefix = '';
  let marker = '';
  if (symbol && input.position === 'after') marker = NBSP + symbol;
  else if (symbol) prefix = symbol === sign ? symbol : symbol + NBSP;

  const unit = kindFromUnit(input.after.trim());
  const named = unit !== null && isCurrency(unit);
  return { prefix, marker, suffix: input.name && !named ? ` ${input.name}` : '' };
}
