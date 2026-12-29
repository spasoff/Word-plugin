import type { Kind, Lang } from '../core';

/** One ribbon button / shortcut per format. `action` is the id used in manifest.xml and shortcuts.json. */
export interface Format {
  kind: Kind;
  action: string;
  label: Record<Lang, string>;
  /** Shorter label for the small task pane tiles, when the full one does not fit. */
  short?: Record<Lang, string>;
  /** Ribbon icon file name, see scripts/make-icons.py. */
  icon: string;
  /** Big symbol on the task pane tile. */
  glyph: string;
  /** Tile colour group. */
  tone: 'numbers' | 'money' | 'measures' | 'other';
  /** Letter for the default shortcut Ctrl+Alt+Shift+<key>, if any. */
  key?: string;
}

export const FORMATS: Format[] = [
  { kind: 'number', action: 'ConvertNumber', label: { bg: 'Число', en: 'Number' }, icon: 'number', glyph: '123', tone: 'numbers', key: 'N' },
  { kind: 'ordinal', action: 'ConvertOrdinal', label: { bg: 'Поредно', en: 'Ordinal' }, icon: 'ordinal', glyph: '1-ви', tone: 'numbers', key: 'O' },
  { kind: 'percent', action: 'ConvertPercent', label: { bg: 'Процент', en: 'Percent' }, icon: 'percent', glyph: '%', tone: 'numbers', key: 'P' },
  { kind: 'fraction', action: 'ConvertFraction', label: { bg: 'Дроб', en: 'Fraction' }, icon: 'fraction', glyph: '½', tone: 'numbers', key: 'F' },
  { kind: 'fractionOver', action: 'ConvertFractionOver', label: { bg: 'Дроб „върху“', en: 'Fraction "over"' }, short: { bg: '„върху“', en: '"over"' }, icon: 'fractionOver', glyph: 'a/b', tone: 'numbers' },
  { kind: 'eur', action: 'ConvertEur', label: { bg: 'Евро', en: 'Euro' }, icon: 'eur', glyph: '€', tone: 'money', key: 'E' },
  { kind: 'bgn', action: 'ConvertBgn', label: { bg: 'Лева', en: 'Leva' }, icon: 'bgn', glyph: 'лв', tone: 'money', key: 'L' },
  { kind: 'usd', action: 'ConvertUsd', label: { bg: 'Долари', en: 'Dollars' }, icon: 'usd', glyph: '$', tone: 'money', key: 'U' },
  { kind: 'meter', action: 'ConvertMeter', label: { bg: 'Метри', en: 'Metres' }, icon: 'meter', glyph: 'м', tone: 'measures', key: 'M' },
  { kind: 'sqm', action: 'ConvertSqm', label: { bg: 'Кв.м.', en: 'Sq. m' }, icon: 'sqm', glyph: 'м²', tone: 'measures', key: 'K' },
  { kind: 'cubic', action: 'ConvertCubic', label: { bg: 'Куб.м.', en: 'Cu. m' }, icon: 'cubic', glyph: 'м³', tone: 'measures' },
  { kind: 'decare', action: 'ConvertDecare', label: { bg: 'Декари', en: 'Decares' }, icon: 'decare', glyph: 'дка', tone: 'measures' },
  { kind: 'hectare', action: 'ConvertHectare', label: { bg: 'Хектари', en: 'Hectares' }, icon: 'hectare', glyph: 'ха', tone: 'measures' },
  { kind: 'kilogram', action: 'ConvertKilogram', label: { bg: 'Килограми', en: 'Kilograms' }, icon: 'kilogram', glyph: 'кг', tone: 'measures' },
  { kind: 'ton', action: 'ConvertTon', label: { bg: 'Тонове', en: 'Tonnes' }, icon: 'ton', glyph: 'т', tone: 'measures' },
  { kind: 'date', action: 'ConvertDate', label: { bg: 'Дата', en: 'Date' }, icon: 'date', glyph: '31', tone: 'other', key: 'D' },
  { kind: 'time', action: 'ConvertTime', label: { bg: 'Час', en: 'Time' }, icon: 'time', glyph: 'ч', tone: 'other', key: 'T' },
  { kind: 'id', action: 'ConvertId', label: { bg: 'Идентификатор', en: 'ID' }, short: { bg: 'Идентиф.', en: 'ID' }, icon: 'id', glyph: '#', tone: 'other', key: 'I' },
  { kind: 'idDigits', action: 'ConvertIdDigits', label: { bg: 'По цифри', en: 'Digit by digit' }, icon: 'idDigits', glyph: '1·2', tone: 'other' },
];

export const APPLY_ACTION = 'ApplySuggestion';
export const APPLY_KEY = 'A';
export const TOGGLE_LANG_ACTION = 'ToggleLanguage';

/** Ribbon language buttons: the one for the current language is greyed out (= selected). */
export const LANG_ACTIONS = { bg: 'SetLanguageBg', en: 'SetLanguageEn' } as const;
export const RIBBON = {
  tab: 'NumWords.Tab',
  langGroup: 'NumWords.Group.Lang',
  langControls: { bg: 'NumWords.SetLanguageBg', en: 'NumWords.SetLanguageEn' },
} as const;

/** Default shortcuts, as in public/shortcuts.json. */
export function defaultShortcuts(): Record<string, string> {
  const out: Record<string, string> = { [APPLY_ACTION]: `Ctrl+Alt+Shift+${APPLY_KEY}` };
  for (const f of FORMATS) if (f.key) out[f.action] = `Ctrl+Alt+Shift+${f.key}`;
  return out;
}

export function formatOf(kind: Kind): Format {
  return FORMATS.find((f) => f.kind === kind)!;
}
