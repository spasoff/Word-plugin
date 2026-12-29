import type { Kind, Noun } from '../types';
import {
  ConversionError, ParsedNumber, parseDate, parseFraction, parseIntList, parseNumber,
  parseNumberWithLetter, parseRoman, parseTime, tokenizeId,
} from '../parse';
import { decimalToWords, digitWord, Gender, integerToWords, ordinalToWords } from './numbers';

interface BgNoun extends Noun { gender: Gender }

const CURRENCIES: Record<'eur' | 'bgn' | 'usd', { main: BgNoun; sub: BgNoun }> = {
  eur: {
    main: { one: 'евро', many: 'евро', gender: 'n' },
    sub: { one: 'евроцент', many: 'евроцента', gender: 'm' },
  },
  bgn: {
    main: { one: 'лев', many: 'лева', gender: 'm' },
    sub: { one: 'стотинка', many: 'стотинки', gender: 'f' },
  },
  usd: {
    main: { one: 'щатски долар', many: 'щатски долара', gender: 'm' },
    sub: { one: 'цент', many: 'цента', gender: 'm' },
  },
};

type MeasuredKind = 'percent' | 'meter' | 'sqm' | 'cubic' | 'decare' | 'hectare' | 'kilogram' | 'ton';

const MEASURES: Record<MeasuredKind, BgNoun> = {
  percent: { one: 'процент', many: 'процента', gender: 'm' },
  meter: { one: 'метър', many: 'метра', gender: 'm' },
  sqm: { one: 'квадратен метър', many: 'квадратни метра', gender: 'm' },
  cubic: { one: 'кубичен метър', many: 'кубични метра', gender: 'm' },
  decare: { one: 'декар', many: 'декара', gender: 'm' },
  hectare: { one: 'хектар', many: 'хектара', gender: 'm' },
  kilogram: { one: 'килограм', many: 'килограма', gender: 'm' },
  ton: { one: 'тон', many: 'тона', gender: 'm' },
};

/** Short forms written right after the number: "5 дка (пет) декара". */
const ABBREVIATIONS: Record<MeasuredKind, string> = {
  percent: '%', meter: 'м', sqm: 'м²', cubic: 'м³', decare: 'дка', hectare: 'ха', kilogram: 'кг', ton: 'т',
};

const MONTHS = [
  'януари', 'февруари', 'март', 'април', 'май', 'юни',
  'юли', 'август', 'септември', 'октомври', 'ноември', 'декември',
];

const SEPARATORS: Record<string, string> = {
  // Notarial practice keeps the dot: "шестдесет и осем хиляди … . петстотин и дванадесет . …"
  '.': '.', ',': ',', '-': 'тире', '/': 'наклонена черта', ':': 'двоеточие',
};

function sign(p: ParsedNumber): string {
  return p.negative ? 'минус ' : '';
}

function counted(int: string, noun: BgNoun): string {
  return `${integerToWords(int, noun.gender)} ${int === '1' ? noun.one : noun.many}`;
}

/** A measured amount as the number and its unit, so the unit can also stand outside the brackets. */
function measureParts(p: ParsedNumber, noun: BgNoun): { number: string; unit: string } {
  if (!p.frac) return { number: sign(p) + integerToWords(p.int, noun.gender), unit: p.int === '1' ? noun.one : noun.many };
  return { number: sign(p) + decimalToWords(p.int, p.frac), unit: noun.many };
}

function measure(p: ParsedNumber, noun: BgNoun): string {
  const m = measureParts(p, noun);
  return `${m.number} ${m.unit}`;
}

/** The date in words, without "година": "десети декември две хиляди двадесет и шеста". */
function dateWords(text: string): string {
  const d = parseDate(text);
  return `${ordinalToWords(String(d.day), 'm')} ${MONTHS[d.month - 1]} ${ordinalToWords(d.year, 'f')}`;
}

/**
 * A measured amount or a date in three parts, for "5 дка (пет) декара" and
 * "10.12.2026 г. (десети декември …) година": the words, the full unit word and its short form.
 */
export function unitPartsBg(text: string, kind: MeasuredKind | 'date'): { number: string; unit: string; abbr: string } {
  if (kind === 'date') return { number: dateWords(text), unit: 'година', abbr: 'г.' };
  return { ...measureParts(parseNumber(text), MEASURES[kind]), abbr: ABBREVIATIONS[kind] };
}

function money(p: ParsedNumber, c: { main: BgNoun; sub: BgNoun }): string {
  const cents = (p.frac + '00').slice(0, 2).replace(/^0/, '') || '0';
  if (cents === '0') return sign(p) + counted(p.int, c.main);
  if (p.int === '0') return sign(p) + counted(cents, c.sub);
  // Notarial practice: "тридесет и девет хиляди двадесет и четири евро осемдесет и три евроцента".
  return `${sign(p)}${counted(p.int, c.main)} ${counted(cents, c.sub)}`;
}

/** "a, b и c" */
function joinList(items: string[]): string {
  if (items.length === 1) return items[0];
  return items.slice(0, -1).join(', ') + ' и ' + items[items.length - 1];
}

/** Cardinal: "13, 14, 21" -> list; "42А" -> "четиридесет и две, буква „А“". */
function cardinal(text: string): string {
  const list = parseIntList(text);
  if (list) return joinList(list.map((n) => integerToWords(n)));
  const lettered = parseNumberWithLetter(text);
  if (lettered) return `${integerToWords(lettered.digits)}, буква „${lettered.letter}“`;
  const p = parseNumber(text);
  return sign(p) + decimalToWords(p.int, p.frac);
}

/** Ordinal (м.р.): "13" -> "тринадесети", "III" -> "трети", "42А" -> "четиридесет и втори-„А“". */
function ordinal(text: string): string {
  const roman = parseRoman(text);
  if (roman !== null) return ordinalToWords(String(roman), 'm');
  const list = parseIntList(text);
  if (list) return joinList(list.map((n) => ordinalToWords(n, 'm')));
  const lettered = parseNumberWithLetter(text);
  if (lettered) return `${ordinalToWords(lettered.digits, 'm')}-„${lettered.letter}“`;
  const p = parseNumber(text);
  if (p.frac) throw new ConversionError('Поредно число не може да е дробно.');
  return ordinalToWords(p.int, 'm');
}

function idToWords(text: string, digitByDigit: boolean): string {
  return tokenizeId(text)
    .map((t) => {
      if (t.type === 'sep') return SEPARATORS[t.value] ?? t.value;
      if (digitByDigit) return [...t.value].map((d) => digitWord(+d)).join(' ');
      const lead = t.value.match(/^0*/)![0].length;
      const zeros = Array(Math.min(lead, t.value.length - 1)).fill('нула');
      return [...zeros, integerToWords(t.value)].join(' ');
    })
    .join(' ');
}

/** The currency name as it stands after the brackets: "1 (един лев) лев", "2,02 (…) лева". */
export function currencyNameBg(text: string, kind: 'eur' | 'bgn' | 'usd'): string {
  const p = parseNumber(text);
  const { main } = CURRENCIES[kind];
  return p.int === '1' && !/[1-9]/.test(p.frac) ? main.one : main.many;
}

export function convertBg(text: string, kind: Kind): string {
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
      // "година" stays outside the brackets: 10.12.2026 (десети декември две хиляди двадесет и шеста) година
      return dateWords(text);
    case 'time': {
      const t = parseTime(text);
      const hours = counted(String(t.hours), { one: 'час', many: 'часа', gender: 'm' });
      if (!t.minutes) return hours;
      return `${hours} и ${counted(String(t.minutes), { one: 'минута', many: 'минути', gender: 'f' })}`;
    }
    case 'fraction': {
      const f = parseFraction(text);
      const den = ordinalToWords(f.denominator, f.numerator === '1' ? 'f' : 'pl');
      return `${integerToWords(f.numerator, 'f')} ${den}`;
    }
    case 'fractionOver': {
      const f = parseFraction(text);
      return `${integerToWords(f.numerator)} върху ${integerToWords(f.denominator)}`;
    }
    case 'id':
      return idToWords(text, false);
    case 'idDigits':
      return idToWords(text, true);
    default:
      throw new ConversionError(`Неподдържан вид: ${kind as string}`);
  }
}
