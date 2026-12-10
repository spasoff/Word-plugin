/** A number read from document text, kept as digit strings so long IDs never lose precision. */
export interface ParsedNumber {
  negative: boolean;
  /** Integer digits without leading zeros ("0" for zero). */
  int: string;
  /** Fraction digits exactly as written (may be ""). */
  frac: string;
}

export class ConversionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConversionError';
  }
}

const GROUP_SEPARATORS = /[\s  ']/g;

/**
 * Finds the first number in `raw` and parses it.
 * Comma is the Bulgarian decimal separator, but "1,250.50" style is also understood:
 * when both "." and "," occur, the last one is the decimal separator. A single comma is
 * always decimal ("4,250" = 4.25); a single dot followed by exactly three digits ("1.250")
 * is read as a thousands separator.
 */
export function parseNumber(raw: string): ParsedNumber {
  const match = raw.match(/([-−]?)\s*(\d[\d\s  .,']*)/);
  if (!match) throw new ConversionError('Не е открито число в селектирания текст.');
  const negative = match[1] !== '';
  let body = match[2].replace(/[\s  .,']+$/, '');
  body = body.replace(GROUP_SEPARATORS, '');

  const lastDot = body.lastIndexOf('.');
  const lastComma = body.lastIndexOf(',');
  let decimalSep: string | null = null;
  if (lastDot >= 0 && lastComma >= 0) {
    decimalSep = lastDot > lastComma ? '.' : ',';
  } else if (lastDot >= 0 || lastComma >= 0) {
    const sep = lastDot >= 0 ? '.' : ',';
    const count = body.split(sep).length - 1;
    const after = body.length - body.lastIndexOf(sep) - 1;
    // A lone comma is always decimal (Bulgarian style); a lone dot before exactly 3 digits is thousands.
    decimalSep = count === 1 && (sep === ',' || after !== 3) ? sep : null;
  }

  let intPart = body;
  let frac = '';
  if (decimalSep) {
    const idx = body.lastIndexOf(decimalSep);
    intPart = body.slice(0, idx);
    frac = body.slice(idx + 1);
  }
  intPart = intPart.replace(/[.,]/g, '');
  if (!/^\d*$/.test(intPart) || !/^\d*$/.test(frac)) {
    throw new ConversionError('Числото не е във валиден формат.');
  }
  const int = intPart.replace(/^0+/, '') || '0';
  return { negative, int, frac };
}

/** Splits digits into groups of three from the right: "1234567" -> [567, 234, 1]. */
export function groupsOf3(digits: string): number[] {
  const out: number[] = [];
  for (let end = digits.length; end > 0; end -= 3) {
    out.push(parseInt(digits.slice(Math.max(0, end - 3), end), 10));
  }
  return out;
}

export function isZero(digits: string): boolean {
  return /^0*$/.test(digits);
}

export interface ParsedDate { day: number; month: number; year: string }

export function parseDate(raw: string): ParsedDate {
  const m = raw.match(/(\d{1,2})\s*[./-]\s*(\d{1,2})\s*[./-]\s*(\d{4}|\d{2})/);
  if (!m) throw new ConversionError('Не е открита дата (очаквам формат ДД.ММ.ГГГГ).');
  const day = parseInt(m[1], 10);
  const month = parseInt(m[2], 10);
  let year = m[3];
  if (year.length === 2) year = '20' + year;
  if (day < 1 || day > 31 || month < 1 || month > 12) {
    throw new ConversionError('Невалидна дата.');
  }
  return { day, month, year: year.replace(/^0+/, '') || '0' };
}

export interface ParsedTime { hours: number; minutes: number }

export function parseTime(raw: string): ParsedTime {
  const m = raw.match(/(\d{1,2})\s*[:.]\s*(\d{2})/);
  if (!m) throw new ConversionError('Не е открит час (очаквам формат ЧЧ:ММ).');
  const hours = parseInt(m[1], 10);
  const minutes = parseInt(m[2], 10);
  if (hours > 24 || minutes > 59) throw new ConversionError('Невалиден час.');
  return { hours, minutes };
}

export interface ParsedFraction { numerator: string; denominator: string }

export function parseFraction(raw: string): ParsedFraction {
  const m = raw.match(/(\d+)\s*\/\s*(\d+)/);
  if (!m) throw new ConversionError('Не е открита дроб (очаквам формат 1/2).');
  const numerator = m[1].replace(/^0+/, '') || '0';
  const denominator = m[2].replace(/^0+/, '') || '0';
  if (denominator === '0') throw new ConversionError('Знаменателят не може да е нула.');
  return { numerator, denominator };
}

export type IdToken = { type: 'digits'; value: string } | { type: 'sep'; value: string };

/** Splits an identifier such as "68134.4082.125" into digit runs and separators. */
export function tokenizeId(raw: string): IdToken[] {
  const tokens: IdToken[] = [];
  for (const m of raw.trim().matchAll(/(\d+)|([^\d\s]+)|(\s+)/g)) {
    if (m[1]) tokens.push({ type: 'digits', value: m[1] });
    else if (m[2]) tokens.push({ type: 'sep', value: m[2] });
  }
  if (!tokens.some((t) => t.type === 'digits')) {
    throw new ConversionError('Не са открити цифри в селектирания текст.');
  }
  return tokens;
}

const ROMAN: Record<string, number> = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };

/** "III" -> 3, "XIV" -> 14. Returns null when the text is not a Roman numeral. */
export function parseRoman(raw: string): number | null {
  const s = raw.trim().toUpperCase();
  if (!/^[IVXLCDM]+$/.test(s)) return null;
  let total = 0;
  for (let i = 0; i < s.length; i++) {
    const v = ROMAN[s[i]];
    const next = ROMAN[s[i + 1]] ?? 0;
    total += v < next ? -v : v;
  }
  return total > 0 ? total : null;
}

/** "13, 14, 21" -> ["13", "14", "21"]; null when the text is not a list of whole numbers. */
export function parseIntList(raw: string): string[] | null {
  const s = raw.trim();
  // A space after the comma tells a list ("13, 14") from a decimal ("13,14").
  if (!/^\d+(\s*[,;]\s+\d+)+$/.test(s)) return null;
  return s.split(/\s*[,;]\s*/).map((n) => n.replace(/^0+(?=\d)/, ''));
}

/** "42А", "42 А", "42-А" -> { digits: "42", letter: "А" }. */
export function parseNumberWithLetter(raw: string): { digits: string; letter: string } | null {
  const m = raw.trim().match(/^(\d+)\s*-?\s*([A-Za-zА-Яа-я])$/);
  return m ? { digits: m[1], letter: m[2].toUpperCase() } : null;
}
