/**
 * ЕИК / БУЛСТАТ: the 9-digit company number of the Bulgarian Trade Register (13 digits for a
 * branch). The last digit is a checksum, so a mistyped number is caught before any lookup.
 */

export interface EikSpan {
  /** Character offsets in the text, without a "BG" prefix. */
  start: number;
  end: number;
  /** Digits only. */
  eik: string;
  /** False when the checksum does not match: most likely a typing mistake. */
  valid: boolean;
}

function check(digits: number[], first: number[], second: number[]): number {
  const sum = (weights: number[]) => weights.reduce((s, w, i) => s + w * digits[i], 0) % 11;
  let r = sum(first);
  if (r === 10) {
    r = sum(second);
    if (r === 10) r = 0;
  }
  return r;
}

/** True for a 9-digit ЕИК or a 13-digit branch number with correct checksum digits. */
export function isValidEik(eik: string): boolean {
  if (!/^(\d{9}|\d{13})$/.test(eik)) return false;
  const d = [...eik].map(Number);
  if (check(d, [1, 2, 3, 4, 5, 6, 7, 8], [3, 4, 5, 6, 7, 8, 9, 10]) !== d[8]) return false;
  if (d.length === 9) return true;
  return check(d.slice(8), [2, 7, 3, 5], [4, 9, 5, 7]) === d[12];
}

/** All 9- and 13-digit numbers in the text that stand on their own (not part of a longer number). */
export function findEiks(text: string): EikSpan[] {
  const out: EikSpan[] = [];
  const re = /(?<![\d.,/-])(\d{13}|\d{9})(?![\d]|[.,/-]\d)/g;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    out.push({ start: m.index, end: m.index + m[1].length, eik: m[1], valid: isValidEik(m[1]) });
  }
  return out;
}

const LABEL = /(ЕИК|БУЛСТАТ|EIK|UIC|BULSTAT|ДДС\s*№)[^\d]{0,12}$/i;

/**
 * The company number to look up for a cursor position in a paragraph:
 * the one the cursor is in or touching; otherwise the one written after "ЕИК" / "БУЛСТАТ";
 * otherwise the only number in the paragraph with a correct checksum.
 */
export function findEikAt(text: string, offset: number): EikSpan | null {
  const all = findEiks(text);
  const under = all.find((s) => offset >= s.start && offset <= s.end);
  if (under) return under;
  const labelled = all.filter((s) => LABEL.test(text.slice(Math.max(0, s.start - 24), s.start)));
  if (labelled.length === 1) return labelled[0];
  if (labelled.length > 1) return nearest(labelled, offset);
  const valid = all.filter((s) => s.valid);
  return valid.length === 1 ? valid[0] : null;
}

function nearest(spans: EikSpan[], offset: number): EikSpan {
  const distance = (s: EikSpan) => Math.min(Math.abs(offset - s.start), Math.abs(offset - s.end));
  return spans.reduce((best, s) => (distance(s) < distance(best) ? s : best));
}
