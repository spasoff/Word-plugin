import type { Kind, Noun } from '../types';
import {
  ConversionError, ParsedNumber, parseDate, parseFraction, parseNumber, parseTime, tokenizeId,
} from '../parse';
import { decimalToWords, digitWord, integerToWords, ordinalToWords } from './numbers';

const CURRENCIES: Record<'eur' | 'bgn' | 'usd', { main: Noun; sub: Noun }> = {
  eur: { main: { one: 'euro', many: 'euros' }, sub: { one: 'cent', many: 'cents' } },
  bgn: { main: { one: 'Bulgarian lev', many: 'Bulgarian leva' }, sub: { one: 'stotinka', many: 'stotinki' } },
  usd: { main: { one: 'US dollar', many: 'US dollars' }, sub: { one: 'cent', many: 'cents' } },
};

const MEASURES: Record<'percent' | 'meter' | 'sqm' | 'cubic' | 'decare', Noun> = {
  percent: { one: 'percent', many: 'percent' },
  meter: { one: 'metre', many: 'metres' },
  sqm: { one: 'square metre', many: 'square metres' },
  cubic: { one: 'cubic metre', many: 'cubic metres' },
  decare: { one: 'decare', many: 'decares' },
};

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const SEPARATORS: Record<string, string> = {
  '.': 'dot', ',': 'comma', '-': 'dash', '/': 'slash', ':': 'colon',
};

function sign(p: ParsedNumber): string {
  return p.negative ? 'minus ' : '';
}

function counted(int: string, noun: Noun): string {
  return `${integerToWords(int)} ${int === '1' ? noun.one : noun.many}`;
}

function measure(p: ParsedNumber, noun: Noun): string {
  if (!p.frac) return sign(p) + counted(p.int, noun);
  return `${sign(p)}${decimalToWords(p.int, p.frac)} ${noun.many}`;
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

export function convertEn(text: string, kind: Kind): string {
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
      return `the ${ordinalToWords(String(d.day))} of ${MONTHS[d.month - 1]} ${integerToWords(d.year)}`;
    }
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
