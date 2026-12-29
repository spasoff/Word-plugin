import { describe, expect, it } from 'vitest';
import { currencyAffixes, currencyName, type CurrencyKind, type CurrencyPrefix } from '../src/core';

const affix = (
  kind: CurrencyKind, prefix: CurrencyPrefix, name: string, number: string, before = '', after = '',
) => {
  const a = currencyAffixes({ kind, prefix, name, number, before, after });
  expect(a.marker).toBe('');
  return `${a.prefix}|${a.suffix}`;
};

describe('currencyAffixes', () => {
  it('default: nothing before, the name after the brackets', () => {
    expect(affix('eur', 'none', 'евро', '39 024,83')).toBe('| евро');
  });

  it('keeps a name that is already written after the number', () => {
    expect(affix('eur', 'none', 'евро', '39 024,83', '', ' евро, платими')).toBe('|');
    expect(affix('bgn', 'none', 'лева', '2,02', '', ' лв.')).toBe('|');
    expect(affix('usd', 'none', 'щатски долара', '1000', '', ' щатски долара')).toBe('|');
  });

  it('name switched off', () => {
    expect(affix('eur', 'none', '', '39 024,83')).toBe('|');
    expect(affix('eur', 'sign', '', '39 024,83')).toBe('€|');
  });

  it('sign and code before the number', () => {
    expect(affix('eur', 'sign', 'евро', '100')).toBe('€| евро');
    expect(affix('usd', 'sign', 'US dollars', '100')).toBe('$| US dollars');
    expect(affix('eur', 'code', 'евро', '100')).toBe('EUR\u00a0| евро');
    expect(affix('usd', 'code', '', '100')).toBe('USD\u00a0|');
    expect(affix('bgn', 'code', '', '100')).toBe('BGN\u00a0|');
  });

  it('a currency without a sign gets nothing for "sign"', () => {
    expect(affix('bgn', 'sign', 'лева', '100')).toBe('| лева');
  });

  it('does not repeat a sign or code that is already there', () => {
    expect(affix('usd', 'sign', '', '$1000')).toBe('|');
    expect(affix('usd', 'code', '', '$1000')).toBe('|');
    expect(affix('eur', 'code', '', '1000', 'сумата от EUR ')).toBe('|');
    expect(affix('eur', 'sign', '', '1000', 'сумата от €')).toBe('|');
    expect(affix('usd', 'code', 'US dollars', '1000', '', ' USD')).toBe('|');
    expect(affix('eur', 'sign', 'евро', '1 250,50', '', ' €')).toBe('|');
  });

  it('a word that merely ends in a code is not a marker', () => {
    expect(affix('eur', 'code', '', '5', 'entrepreneur ')).toBe('EUR\u00a0|');
  });
});

describe('sign or code after the number', () => {
  const after = (kind: CurrencyKind, prefix: CurrencyPrefix, number: string, text = '') =>
    currencyAffixes({ kind, prefix, position: 'after', name: 'евро', number, before: '', after: text });

  it('goes between the number and the brackets', () => {
    expect(after('eur', 'sign', '100')).toEqual({ prefix: '', marker: '\u00a0€', suffix: ' евро' });
    expect(after('usd', 'code', '100')).toEqual({ prefix: '', marker: '\u00a0USD', suffix: ' евро' });
  });

  it('nothing is added for "none", for a currency without a sign, or when already marked', () => {
    expect(after('eur', 'none', '100').marker).toBe('');
    expect(after('bgn', 'sign', '100').marker).toBe('');
    expect(after('usd', 'sign', '$100').marker).toBe('');
    expect(after('eur', 'sign', '100', ' €').marker).toBe('');
  });
});

describe('currencyName', () => {
  it.each([
    ['1', 'bgn', 'bg', 'лев'],
    ['1,00', 'bgn', 'bg', 'лев'],
    ['1,50', 'bgn', 'bg', 'лева'],
    ['2,02 лв.', 'bgn', 'bg', 'лева'],
    ['39 024,83', 'eur', 'bg', 'евро'],
    ['$1000', 'usd', 'bg', 'щатски долара'],
    ['1', 'usd', 'bg', 'щатски долар'],
    ['1', 'eur', 'en', 'euro'],
    ['39 024,83', 'eur', 'en', 'euros'],
    ['1000', 'usd', 'en', 'US dollars'],
  ] as const)('%s %s %s -> %s', (text, kind, lang, name) => {
    expect(currencyName(text, kind, lang)).toBe(name);
  });
});
