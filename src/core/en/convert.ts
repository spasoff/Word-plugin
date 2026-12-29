import type { Kind, Noun } from '../types';
import {
  ConversionError, ParsedNumber, parseDate, parseFraction, parseIntList, parseNumber,
  parseNumberWithLetter, parseRoman, parseTime, tokenizeId,
} from '../parse';
import { decimalToWords, digitWord, integerToWords, ordinalToWords } from './numbers';

const CURRENCIES: Record<'eur' | 'bgn' | 'usd', { main: Noun; sub: Noun }> = {
  eur: { main: { one: 'euro', many: 'euros' }, sub: { one: 'cent', many: 'cents' } },
  bgn: { main: { one: 'Bulgarian lev', many: 'Bulgarian leva' }, sub: { one: 'stotinka', many: 'stotinki' } },
  usd: { main: { one: 'US dollar', many: 'US dollars' }, sub: { one: 'cent', many: 'cents' } },
};

type MeasuredKind = 'percent' | 'meter' | 'sqm' | 'cubic' | 'decare' | 'hectare' | 'kilogram' | 'ton';

const MEASURES: Record<MeasuredKind, Noun> = {
  percent: { one: 'percent', many: 'percent' },
  meter: { one: 'metre', many: 'metres' },
  sqm: { one: 'square metre', many: 'square metres' },
  cubic: { one: 'cubic metre', many: 'cubic metres' },
  decare: { one: 'decare', many: 'decares' },
  hectare: { one: 'hectare', many: 'hectares' },
  kilogram: { one: 'kilogram', many: 'kilograms' },
  ton: { one: 'tonne', many: 'tonnes' },
};

/** Short forms written right after the number: "5 ha (five) hectares". */
const ABBREVIATIONS: Record<MeasuredKind, string> = {
  percent: '%', meter: 'm', sqm: 'm²', cubic: 'm³', decare: 'daa', hectare: 'ha', kilogram: 'kg', ton: 't',
};

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const SEPARATORS: Record<string, string> = {
  '.': '.', ',': ',', '-': 'dash', '/': 'slash', ':': 'colon',
};

function sign(p: ParsedNumber): string {
  return p.negative ? 'minus ' : '';
}

function counted(int: string, noun: Noun): string {
  return `${integerToWords(int)} ${int === '1' ? noun.one : noun.many}`;
}

/** A measured amount as the number and its unit, so the unit can also stand outside the brackets. */
function measureParts(p: ParsedNumber, noun: Noun): { number: string; unit: string } {
  if (!p.frac) return { number: sign(p) + integerToWords(p.int), unit: p.int === '1' ? noun.one : noun.many };
  return { number: sign(p) + decimalToWords(p.int, p.frac), unit: noun.many };
}

function measure(p: ParsedNumber, noun: Noun): string {
  const m = measureParts(p, noun);
  return `${m.number} ${m.unit}`;
}

function dateWords(text: string): string {
  const d = parseDate(text);
  return `the ${ordinalToWords(String(d.day))} of ${MONTHS[d.month - 1]} ${integerToWords(d.year)}`;
}

/** A measured amount or a date in three parts: the words, the full unit word and its short form. */
export function unitPartsEn(text: string, kind: MeasuredKind | 'date'): { number: string; unit: string; abbr: string } {
  // English dates take no "г." and no "year" after them.
  if (kind === 'date') return { number: dateWords(text), unit: '', abbr: '' };
  return { ...measureParts(parseNumber(text), MEASURES[kind]), abbr: ABBREVIATIONS[kind] };
}

function money(p: ParsedNumber, c: { main: Noun; sub: Noun }): string {
  const cents = (p.frac + '00').slice(0, 2).replace(/^0/, '') || '0';
  if (cents === '0') return sign(p) + counted(p.int, c.main);
  if (p.int === '0') return sign(p) + counted(cents, c.sub);
  return `${sign(p)}${counted(p.int, c.main)} and ${counted(cents, c.sub)}`;
}

function fractionWord(numerator: string, denominator: string): string {
  const plural = numerator !== '1';
  if (denominator === '2') return plural ? 'halves' : 'half';
  if (denominator === '4') return plural ? 'quarters' : 'quarter';
  const ord = ordinalToWords(denominator);
  return plural ? ord + 's' : ord;
}

function joinList(items: string[]): string {
  if (items.length === 1) return items[0];
  return items.slice(0, -1).join(', ') + ' and ' + items[items.length - 1];
}

function cardinal(text: string): string {
  const list = parseIntList(text);
  if (list) return joinList(list.map((n) => integerToWords(n)));
  const lettered = parseNumberWithLetter(text);
  if (lettered) return `${integerToWords(lettered.digits)}, letter "${lettered.letter}"`;
  const p = parseNumber(text);
  return sign(p) + decimalToWords(p.int, p.frac);
}

function ordinal(text: string): string {
  const roman = parseRoman(text);
  if (roman !== null) return ordinalToWords(String(roman));
  const list = parseIntList(text);
  if (list) return joinList(list.map((n) => ordinalToWords(n)));
  const lettered = parseNumberWithLetter(text);
  if (lettered) return `${ordinalToWords(lettered.digits)}-"${lettered.letter}"`;
  const p = parseNumber(text);
  if (p.frac) throw new ConversionError('An ordinal number cannot have decimals.');
  return ordinalToWords(p.int);
}

function idToWords(text: string, digitByDigit: boolean): string {
  return tokenizeId(text)
    .map((t) => {
      if (t.type === 'sep') return SEPARATORS[t.value] ?? t.value;
      if (digitByDigit) return [...t.value].map((d) => digitWord(+d)).join(' ');
      const lead = t.value.match(/^0*/)![0].length;
      const zeros = Array(Math.min(lead, t.value.length - 1)).fill('zero');
      return [...zeros, integerToWords(t.value)].join(' ');
    })
    .join(' ');
}

/** The currency name as it stands after the brackets: "1 (one euro) euro", "2.02 (…) euros". */
export function currencyNameEn(text: string, kind: 'eur' | 'bgn' | 'usd'): string {
  const p = parseNumber(text);
  const { main } = CURRENCIES[kind];
  return p.int === '1' && !/[1-9]/.test(p.frac) ? main.one : main.many;
}

export function convertEn(text: string, kind: Kind): string {
  switch (kind) {
    case 'number':
      return cardinal(text);
    case 'ordinal':
      return ordinal(text);
    case 'percent': case 'meter': case 'sqm': case 'cubic': case 'decare':
    case 'hectare': case 'kilogram': case 'ton':
      return measure(parseNumber(text), MEASURES[kind]);
    case 'eur': case 'bgn': case 'usd':
      return money(parseNumber(text), CURRENCIES[kind]);
    case 'date':
      return dateWords(text);
    case 'time': {
      const t = parseTime(text);
      const hours = counted(String(t.hours), { one: 'hour', many: 'hours' });
      if (!t.minutes) return hours;
      return `${hours} and ${counted(String(t.minutes), { one: 'minute', many: 'minutes' })}`;
    }
    case 'fraction': {
      const f = parseFraction(text);
      return `${integerToWords(f.numerator)} ${fractionWord(f.numerator, f.denominator)}`;
    }
    case 'fractionOver': {
      const f = parseFraction(text);
      return `${integerToWords(f.numerator)} over ${integerToWords(f.denominator)}`;
    }
    case 'id':
      return idToWords(text, false);
    case 'idDigits':
      return idToWords(text, true);
    default:
      throw new ConversionError(`Unsupported kind: ${kind as string}`);
  }
}
