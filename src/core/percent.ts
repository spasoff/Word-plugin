import type { SignPosition } from './types';

export interface PercentInput {
  /** Write the "%" sign next to the number. */
  sign: boolean;
  /** Where the sign goes: "15%" / "%15". After the number when left out. */
  position?: SignPosition;
  /** The word to write after the brackets ("процента"), or '' to write none. */
  word: string;
  /** The number as it stands in the document, e.g. "15" or "0,741 %". */
  number: string;
  /** Paragraph text before and after the number. */
  before: string;
  after: string;
}

const WORD_AFTER = /^\s*(процент|percent|per\s+cent|на\s+сто)/i;

/**
 * What to add around "number (words)" for a percentage: `prefix` goes right before the number,
 * `marker` right after it (before the opening bracket) and `suffix` after the closing bracket.
 * A "%" or a word already written next to the number is not added again, and nothing is removed.
 */
export function percentAffixes(input: PercentInput): { prefix: string; marker: string; suffix: string } {
  const marked = input.number.includes('%') || /%\s*[-\u2212]?\s*$/.test(input.before) || /^\s*%/.test(input.after);
  const sign = input.sign && !marked ? '%' : '';
  const before = input.position === 'before';
  const named = WORD_AFTER.test(input.after);
  return {
    prefix: before ? sign : '',
    marker: before ? '' : sign,
    suffix: input.word && !named ? ` ${input.word}` : '',
  };
}
