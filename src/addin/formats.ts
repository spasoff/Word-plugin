import type { Kind, Lang } from '../core';

/** One ribbon button / shortcut per format. `action` is the id used in manifest.xml and shortcuts.json. */
export interface Format {
  kind: Kind;
  action: string;
  label: Record<Lang, string>;
  /** Icon glyph, see scripts/make-icons.py. */
  icon: string;
  /** Letter for the default shortcut Ctrl+Alt+Shift+<key>, if any. */
  key?: string;
}

export const FORMATS: Format[] = [
  { kind: 'number', action: 'ConvertNumber', label: { bg: 'Число', en: 'Number' }, icon: 'number', key: 'N' },
  { kind: 'ordinal', action: 'ConvertOrdinal', label: { bg: 'Поредно', en: 'Ordinal' }, icon: 'ordinal', key: 'O' },
  { kind: 'percent', action: 'ConvertPercent', label: { bg: 'Процент', en: 'Percent' }, icon: 'percent', key: 'P' },
  { kind: 'fraction', action: 'ConvertFraction', label: { bg: 'Дроб', en: 'Fraction' }, icon: 'fraction', key: 'F' },
  { kind: 'fractionOver', action: 'ConvertFractionOver', label: { bg: 'Дроб „върху“', en: 'Fraction "over"' }, icon: 'fractionOver' },
  { kind: 'eur', action: 'ConvertEur', label: { bg: 'Евро', en: 'Euro' }, icon: 'eur', key: 'E' },
  { kind: 'bgn', action: 'ConvertBgn', label: { bg: 'Лева', en: 'Leva' }, icon: 'bgn', key: 'L' },
  { kind: 'usd', action: 'ConvertUsd', label: { bg: 'Долари', en: 'Dollars' }, icon: 'usd', key: 'U' },
  { kind: 'meter', action: 'ConvertMeter', label: { bg: 'Метри', en: 'Metres' }, icon: 'meter', key: 'M' },
  { kind: 'sqm', action: 'ConvertSqm', label: { bg: 'Кв.м.', en: 'Sq. m' }, icon: 'sqm', key: 'K' },
  { kind: 'cubic', action: 'ConvertCubic', label: { bg: 'Куб.м.', en: 'Cu. m' }, icon: 'cubic' },
  { kind: 'decare', action: 'ConvertDecare', label: { bg: 'Декари', en: 'Decares' }, icon: 'decare' },
  { kind: 'date', action: 'ConvertDate', label: { bg: 'Дата', en: 'Date' }, icon: 'date', key: 'D' },
  { kind: 'time', action: 'ConvertTime', label: { bg: 'Час', en: 'Time' }, icon: 'time', key: 'T' },
  { kind: 'id', action: 'ConvertId', label: { bg: 'Идентификатор', en: 'ID' }, icon: 'id', key: 'I' },
  { kind: 'idDigits', action: 'ConvertIdDigits', label: { bg: 'По цифри', en: 'Digit by digit' }, icon: 'idDigits' },
];

export const APPLY_ACTION = 'ApplySuggestion';
export const APPLY_KEY = 'A';
export const TOGGLE_LANG_ACTION = 'ToggleLanguage';

export function formatOf(kind: Kind): Format {
  return FORMATS.find((f) => f.kind === kind)!;
}
