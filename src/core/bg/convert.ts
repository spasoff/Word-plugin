import type { Kind, Noun } from '../types';
import {
  ConversionError, ParsedNumber, parseDate, parseFraction, parseNumber, parseTime, tokenizeId,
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

const MEASURES: Record<'percent' | 'meter' | 'sqm' | 'cubic' | 'decare', BgNoun> = {
  percent: { one: 'процент', many: 'процента', gender: 'm' },
  meter: { one: 'метър', many: 'метра', gender: 'm' },
  sqm: { one: 'квадратен метър', many: 'квадратни метра', gender: 'm' },
  cubic: { one: 'кубичен метър', many: 'кубични метра', gender: 'm' },
  decare: { one: 'декар', many: 'декара', gender: 'm' },
};

const MONTHS = [
  'януари', 'февруари', 'март', 'април', 'май', 'юни',
  'юли', 'август', 'септември', 'октомври', 'ноември', 'декември',
];

const SEPARATORS: Record<string, string> = {
  '.': 'точка', ',': 'запетая', '-': 'тире', '/': 'наклонена черта', ':': 'двоеточие',
};

function sign(p: ParsedNumber): string {
  return p.negative ? 'минус ' : '';
}

function counted(int: string, noun: BgNoun): string {
  return `${integerToWords(int, noun.gender)} ${int === '1' ? noun.one : noun.many}`;
}

function measure(p: ParsedNumber, noun: BgNoun): string {
  if (!p.frac) return sign(p) + counted(p.int, noun);
  return `${sign(p)}${decimalToWords(p.int, p.frac)} ${noun.many}`;
}

function money(p: ParsedNumber, c: { main: BgNoun; sub: BgNoun }): string {
  const cents = (p.frac + '00').slice(0, 2).replace(/^0/, '') || '0';
  if (cents === '0') return sign(p) + counted(p.int, c.main);
  if (p.int === '0') return sign(p) + counted(cents, c.sub);
  return `${sign(p)}${counted(p.int, c.main)} и ${counted(cents, c.sub)}`;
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

export function convertBg(text: string, kind: Kind): string {
  switch (kind) {
    case 'number': {
      const p = parseNumber(text);
      return sign(p) + decimalToWords(p.int, p.frac);
    }
    case 'percent': case 'meter': case 'sqm': case 'cubic': case 'decare':
      return measure(parseNumber(text), MEASURES[kind]);
    case 'eur': case 'bgn': case 'usd':
      return money(parseNumber(text), CURRENCIES[kind]);
    case 'date': {
      const d = parseDate(text);
      return `${ordinalToWords(String(d.day), 'm')} ${MONTHS[d.month - 1]} ${ordinalToWords(d.year, 'f')} година`;
    }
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
