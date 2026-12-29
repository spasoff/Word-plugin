import { convertBg, currencyNameBg, unitPartsBg } from './bg/convert';
import type { CurrencyKind } from './currency';
import { convertEn, currencyNameEn, unitPartsEn } from './en/convert';
import type { UnitKind } from './units';
import type { Kind, Lang } from './types';

export { ConversionError, parseNumber } from './parse';
export type { Kind, Lang, SignPosition } from './types';
export { KINDS, SIGN_POSITIONS, bracketed } from './types';
export { percentAffixes } from './percent';
export { MEASURE_KINDS, isMeasure, unitAffixes, type MeasureKind, type UnitKind } from './units';
export { findNumberAt, kindFromUnit, type NumberSpan } from './cursor';
export {
  CURRENCIES, CURRENCY_POSITIONS, CURRENCY_PREFIXES, currencyAffixes, isCurrency,
  type CurrencyKind, type CurrencyPosition, type CurrencyPrefix,
} from './currency';
import { kindFromUnit } from './cursor';

/** The words for the brackets, the full unit word for after them, and the unit's short form. */
export interface UnitParts { number: string; unit: string; abbr: string }

interface Language {
  convert: (text: string, kind: Kind) => string;
  currencyName: (text: string, kind: CurrencyKind) => string;
  unitParts: (text: string, kind: UnitKind | 'percent') => UnitParts;
}

/** Adding a language = adding one entry here. */
const LANGUAGES: Record<Lang, Language> = {
  bg: { convert: convertBg, currencyName: currencyNameBg, unitParts: unitPartsBg },
  en: { convert: convertEn, currencyName: currencyNameEn, unitParts: unitPartsEn },
};

/** Converts the selected text to words. Throws ConversionError with a user-facing message. */
export function convert(text: string, kind: Kind, lang: Lang = 'bg'): string {
  return LANGUAGES[lang].convert(text, kind);
}

/** The currency name written after the brackets, agreeing with the amount: "лев" / "лева". */
export function currencyName(text: string, kind: CurrencyKind, lang: Lang = 'bg'): string {
  return LANGUAGES[lang].currencyName(text, kind);
}

/** A measured amount, a percentage or a date in parts: "пет" + "декара" + "дка". */
export function unitParts(text: string, kind: UnitKind | 'percent', lang: Lang = 'bg'): UnitParts {
  return LANGUAGES[lang].unitParts(text, kind);
}

/** A percentage as the number in words and the word for "percent": "петнадесет" + "процента". */
export function percentParts(text: string, lang: Lang = 'bg'): { number: string; unit: string } {
  const { number, unit } = unitParts(text, 'percent', lang);
  return { number, unit };
}

/**
 * Guesses the kind from symbols in the selection, for a single "Convert" button:
 * "$1000" -> usd, "25%" -> percent, "12.03.2025" -> date, "68134.4082.125" -> id.
 */
export function detectKind(text: string): Kind {
  const t = text.trim().toLowerCase();
  if (/\$|usd|долар/.test(t)) return 'usd';
  if (/€|eur|евро/.test(t)) return 'eur';
  if (/лв|bgn|лев/.test(t)) return 'bgn';
  if (/%|процент|percent/.test(t)) return 'percent';
  if (/кв\.?\s*м|m2|m²|sq\.?\s*m/.test(t)) return 'sqm';
  if (/куб\.?\s*м|m3|m³/.test(t)) return 'cubic';
  if (/дка|декар/.test(t)) return 'decare';
  const unit = kindFromUnit(t.replace(/^[^a-zа-я]*/, ''));
  if (unit === 'hectare' || unit === 'kilogram' || unit === 'ton') return unit;
  if (/^\d{1,2}\.\d{1,2}\.\d{4}/.test(t)) return 'date';
  if (/^\d{1,2}:\d{2}$/.test(t)) return 'time';
  if (/^\d+\s*\/\s*\d+$/.test(t)) return 'fraction';
  if (/^[ivxlcdm]+$/.test(t)) return 'ordinal';
  if (/^\d{1,3}([.\s\u00a0]\d{3})+(,\d+)?$/.test(t)) return 'number';
  if (/^\d+(\.\d+){2,}$/.test(t) || /^\d+[-/]\d+/.test(t)) return 'id';
  if (/\d\s*(м|m)\.?$/.test(t)) return 'meter';
  return 'number';
}

/**
 * Suggests the kind to use for a new selection ("Suggestion Format").
 * Symbols in the text win ("$", "%", "кв.м."...). A bare number like "39 024,83" gets
 * the kind the user chose last time, if it can be read that way; otherwise "number".
 */
export function suggestKind(text: string, lastKind?: Kind, lang: Lang = 'bg', after = ''): Kind {
  let detected = detectKind(text);
  if (detected === 'number' && after) detected = kindFromUnit(after) ?? 'number';
  if (detected !== 'number' || !lastKind || lastKind === 'number') return detected;
  try {
    convert(text, lastKind, lang);
    return lastKind;
  } catch {
    return detected;
  }
}

/**
 * Where to put the words inside the selection, as a character count from its start.
 * Notarial style puts the brackets right after the number, before a unit written out after it:
 * "39 024,83 евро" -> after "39 024,83"; "0,741 %" -> after "%"; "42А" -> after "А";
 * "10.12.2026 г." -> after "2026". Leading/trailing spaces in the selection are skipped.
 */
export function insertionOffset(text: string): number {
  const trimmedEnd = text.replace(/\s+$/, '').length;
  if (/^\s*[IVXLCDMivxlcdm]+\s*$/.test(text)) return trimmedEnd;
  let end = -1;
  for (let i = 0; i < trimmedEnd; i++) if (/\d/.test(text[i])) end = i + 1;
  if (end < 0) return trimmedEnd;
  const rest = text.slice(end, trimmedEnd);
  // "%" and a block letter belong to the number ("42А", "42 А"); a lower-case unit after a space does not ("3 м").
  const attached = rest.match(/^(\s?%|-?[A-Za-zА-Яа-я](?![A-Za-zА-Яа-я.])|\s-?[A-ZА-Я](?![A-Za-zА-Яа-я.]))/);
  if (attached) end += attached[0].length;
  return end;
}
