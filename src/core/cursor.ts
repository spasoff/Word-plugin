import type { Kind } from './types';

/** A number found around the cursor in a paragraph of text. */
export interface NumberSpan {
  /** Character offsets of the number in the paragraph text. */
  start: number;
  end: number;
  /** The number as it appears, e.g. "39 024,83", "$1000", "0,741 %", "42А". */
  text: string;
  /** The words right after it, used to recognise a unit: "евро", "квадратни метра". */
  after: string;
  /**
   * True when it is not clear where the number ends, e.g. "13 125" could be one number
   * (13125) or two ("апартамент 13" + "125"). Then nothing is converted until the user selects it.
   */
  ambiguous: boolean;
  /** When ambiguous: just the group under the cursor ("125" of "13 125"), to offer as a choice. */
  narrow?: { start: number; end: number; text: string };
}

const isDigit = (c: string | undefined) => c !== undefined && c >= '0' && c <= '9';
const GLUED_SEPARATORS = '.,/:-';
const SPACES = '   ';

/**
 * Finds the number the cursor is in or touching (cursor right after the last digit counts).
 * - Separators count only when glued between digits: "98,16", "68134.512.271", "10.12.2026",
 *   "5/6", "14:30". In "13, 14" the cursor picks one number.
 * - Thousands written with a space join when the groups have exactly 3 digits: "39 024,83".
 * - A glued "$", "€" or minus before it, a "%" after it and a glued capital letter ("42А") belong to it.
 * - Without digits nearby, a Roman numeral under the cursor ("III") is returned.
 * - A space join is trusted only with glued decimals ("39 024,83"), three or more groups
 *   ("1 250 000") or a money/measure word after it ("39 024 евро"); otherwise `ambiguous` is set.
 */
export function findNumberAt(text: string, offset: number): NumberSpan | null {
  const inToken = (i: number) =>
    isDigit(text[i]) || (GLUED_SEPARATORS.includes(text[i] ?? '#') && isDigit(text[i - 1]) && isDigit(text[i + 1]));

  let p = offset;
  if (!inToken(p)) p = offset - 1;
  if (!inToken(p)) return romanAt(text, offset);

  let start = p;
  let end = p + 1;
  while (start > 0 && inToken(start - 1)) start--;
  while (end < text.length && inToken(end)) end++;
  const tokenStart = start;
  const tokenEnd = end;

  // Thousands groups separated by a space: "39 024,83", "1 250 000".
  let joined = false;
  const leadRun = () => { let i = start; while (isDigit(text[i])) i++; return i - start; };
  while (leadRun() === 3 && SPACES.includes(text[start - 1] ?? '#') && isDigit(text[start - 2])) {
    let s = start - 2;
    while (s > 0 && isDigit(text[s - 1])) s--;
    const len = start - 1 - s;
    if (len > 3 || GLUED_SEPARATORS.includes(text[s - 1] ?? '#') && isDigit(text[s - 2])) break;
    start = s;
    joined = true;
  }
  const plainDigits = () => /^\d{1,3}([   ]\d{3})*$/.test(text.slice(start, end));
  while (plainDigits() && SPACES.includes(text[end] ?? '#')
    && isDigit(text[end + 1]) && isDigit(text[end + 2]) && isDigit(text[end + 3]) && !isDigit(text[end + 4])) {
    end += 4;
    joined = true;
    // Glued decimals after the last group: "39 024,83".
    if (',.'.includes(text[end] ?? '#') && isDigit(text[end + 1])) {
      end += 1;
      while (isDigit(text[end])) end++;
      break;
    }
  }

  [start, end] = withSymbols(text, start, end);
  const found = text.slice(start, end);
  const after = wordsAfter(text, end);
  let ambiguous = false;
  if (joined) {
    const core = found.replace(/^[$€\-\u2212]/, '');
    const hasDecimals = /[.,]\d+$/.test(core);
    const groups = core.split(/[ \u00A0\u202F]/).length;
    ambiguous = !hasDecimals && groups < 3 && kindFromUnit(after) === null;
  }
  if (!ambiguous) return { start, end, text: found, after, ambiguous };
  const [ns, ne] = withSymbols(text, tokenStart, tokenEnd);
  return { start, end, text: found, after, ambiguous, narrow: { start: ns, end: ne, text: text.slice(ns, ne) } };
}

/** Adds a glued "$"/"€"/minus before, and a "%" or a glued capital letter ("42А") after. */
function withSymbols(text: string, start: number, end: number): [number, number] {
  if ('$€-\u2212'.includes(text[start - 1] ?? '#')) start--;
  if (text[end] === '%') end++;
  else if (SPACES.includes(text[end] ?? '#') && text[end + 1] === '%') end += 2;
  else if (/[A-ZА-Я]/.test(text[end] ?? '') && !/[A-Za-zА-Яа-я]/.test(text[end + 1] ?? '')) end++;
  return [start, end];
}

function romanAt(text: string, offset: number): NumberSpan | null {
  const isLetter = (c: string | undefined) => c !== undefined && /[A-Za-z]/.test(c);
  let start = offset;
  let end = offset;
  while (start > 0 && isLetter(text[start - 1])) start--;
  while (isLetter(text[end])) end++;
  const word = text.slice(start, end);
  if (!/^[IVXLCDM]+$/.test(word)) return null;
  return { start, end, text: word, after: wordsAfter(text, end), ambiguous: false };
}

/** The next two words after the number, for unit detection. */
function wordsAfter(text: string, end: number): string {
  return text.slice(end, end + 40).trim().split(/\s+/).slice(0, 2).join(' ');
}

/** Recognises a unit written after the number: "евро", "лв.", "квадратни метра", "USD". */
export function kindFromUnit(after: string): Kind | null {
  const t = after.toLowerCase();
  if (/^(\$|usd|щатски|долар)/.test(t)) return 'usd';
  if (/^(€|eur|евро)/.test(t)) return 'eur';
  if (/^(лв|лев|bgn)/.test(t)) return 'bgn';
  if (/^(%|процент|percent)/.test(t)) return 'percent';
  if (/^(кв\.?\s*м|квадратн|m2|m²|sq)/.test(t)) return 'sqm';
  if (/^(куб\.?\s*м|кубичн|кубическ|m3|m³)/.test(t)) return 'cubic';
  if (/^(дка|декар)/.test(t)) return 'decare';
  if (/^((ха|ha)\.?(?![a-zа-я])|хектар|hectare)/.test(t)) return 'hectare';
  if (/^((кг|kg)\.?(?![a-zа-я])|килограм|kilogram)/.test(t)) return 'kilogram';
  if (/^([тt]\.?(\s|$|,)|(тон(а|ове)?|tonnes?|tons?)(?![a-zа-я]))/.test(t + ' ')) return 'ton';
  if (/^(м\.?|метра|метър|линейни метра)(\s|$|,)/.test(t + ' ')) return 'meter';
  return null;
}
