import { describe, expect, it } from 'vitest';
import { convert, detectKind, parseNumber, suggestKind } from '../src/core';

const en = (text: string, kind: Parameters<typeof convert>[1]) => convert(text, kind, 'en');

describe('English conversions', () => {
  it.each([
    ['number', '0', 'zero'],
    ['number', '21', 'twenty-one'],
    ['number', '105', 'one hundred and five'],
    ['number', '1005', 'one thousand and five'],
    ['number', '1250', 'one thousand two hundred and fifty'],
    ['number', '1000000', 'one million'],
    ['number', '12,05', 'twelve point zero five'],
    ['percent', '25%', 'twenty-five percent'],
    ['usd', '$1000', 'one thousand US dollars'],
    ['usd', '$1.01', 'one US dollar and one cent'],
    ['eur', '1 250,50 €', 'one thousand two hundred and fifty euros and fifty cents'],
    ['bgn', '2 лв.', 'two Bulgarian leva'],
    ['sqm', '1 кв.м.', 'one square metre'],
    ['date', '12.03.2025', 'the twelfth of March two thousand and twenty-five'],
    ['date', '01.05.2024', 'the first of May two thousand and twenty-four'],
    ['time', '14:30', 'fourteen hours and thirty minutes'],
    ['fraction', '1/2', 'one half'],
    ['fraction', '3/4', 'three quarters'],
    ['fraction', '2/3', 'two thirds'],
    ['fractionOver', '3/4', 'three over four'],
    ['id', '68134.4082.125', 'sixty-eight thousand one hundred and thirty-four . four thousand and eighty-two . one hundred and twenty-five'],
    ['idDigits', '12-05', 'one two dash zero five'],
    ['ordinal', '13', 'thirteenth'],
    ['ordinal', 'III', 'third'],
    ['ordinal', '42A', 'forty-second-"A"'],
    ['number', '42A', 'forty-two, letter "A"'],
    ['number', '19, 20', 'nineteen and twenty'],
  ] as const)('%s %s', (kind, input, words) => {
    expect(en(input, kind)).toBe(words);
  });
});

describe('number parsing', () => {
  it.each([
    ['1 250,50', '1250', '50'],
    ['1.250,50', '1250', '50'],
    ['1,250.50', '1250', '50'],
    ['1.250', '1250', ''],
    ['1,5', '1', '5'],
    ['4,250', '4', '250'],
    ['12.5', '12', '5'],
    ['1 000', '1000', ''],
    ['$ 1000', '1000', ''],
    ['0012', '12', ''],
  ])('%s', (raw, int, frac) => {
    const p = parseNumber(raw);
    expect([p.int, p.frac]).toEqual([int, frac]);
  });
});

describe('detectKind', () => {
  it.each([
    ['$1000', 'usd'],
    ['1000 USD', 'usd'],
    ['1 250,50 €', 'eur'],
    ['100 лв.', 'bgn'],
    ['25%', 'percent'],
    ['125 кв.м.', 'sqm'],
    ['12 куб.м.', 'cubic'],
    ['4 дка', 'decare'],
    ['12.03.2025', 'date'],
    ['14:30', 'time'],
    ['3/4', 'fraction'],
    ['III', 'ordinal'],
    ['68134.4082.125', 'id'],
    ['1.250.000', 'number'],
    ['1250', 'number'],
  ])('%s -> %s', (text, kind) => {
    expect(detectKind(text)).toBe(kind);
  });
});

describe('suggestKind', () => {
  it('repeats the last choice for a bare number', () => {
    expect(suggestKind('39 024,83', 'eur')).toBe('eur');
    expect(suggestKind('98,16', 'sqm')).toBe('sqm');
  });
  it('lets symbols in the text win over the last choice', () => {
    expect(suggestKind('25%', 'eur')).toBe('percent');
    expect(suggestKind('$1000', 'eur')).toBe('usd');
  });
  it('falls back when the last choice does not fit', () => {
    expect(suggestKind('1250', 'date')).toBe('number');
    expect(suggestKind('1250')).toBe('number');
  });
});
