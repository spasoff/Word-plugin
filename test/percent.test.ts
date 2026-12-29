import { describe, expect, it } from 'vitest';
import { convert, percentAffixes, percentParts, type SignPosition } from '../src/core';

const affix = (number: string, o: { sign?: boolean; position?: SignPosition; word?: string; before?: string; after?: string } = {}) => {
  const a = percentAffixes({
    sign: o.sign ?? true, position: o.position, word: o.word ?? 'процента', number,
    before: o.before ?? '', after: o.after ?? '',
  });
  return `${a.prefix}|${a.marker}|${a.suffix}`;
};

describe('percentAffixes', () => {
  it('default: 15 -> 15% (…) процента', () => {
    expect(affix('15')).toBe('|%| процента');
  });

  it('sign before the number', () => {
    expect(affix('15', { position: 'before' })).toBe('%|| процента');
  });

  it('switches', () => {
    expect(affix('15', { sign: false })).toBe('|| процента');
    expect(affix('15', { word: '' })).toBe('|%|');
    expect(affix('15', { sign: false, word: '' })).toBe('||');
  });

  it('does not repeat a sign or a word that is already there', () => {
    expect(affix('25%')).toBe('|| процента');
    expect(affix('0,741 %')).toBe('|| процента');
    expect(affix('25', { after: ' % годишно' })).toBe('|| процента');
    expect(affix('25', { before: 'лихва %' })).toBe('|| процента');
    expect(affix('25', { after: ' процента годишно' })).toBe('|%|');
    expect(affix('25', { after: ' percent' })).toBe('|%|');
  });
});

describe('percentParts', () => {
  it.each([
    ['15', 'bg', 'петнадесет', 'процента'],
    ['1', 'bg', 'един', 'процент'],
    ['2%', 'bg', 'два', 'процента'],
    ['0,741 %', 'bg', 'нула цяло седемстотин четиридесет и една хилядни', 'процента'],
    ['15', 'en', 'fifteen', 'percent'],
  ] as const)('%s %s -> %s + %s', (text, lang, number, unit) => {
    expect(percentParts(text, lang)).toEqual({ number, unit });
    expect(convert(text, 'percent', lang)).toBe(`${number} ${unit}`);
  });
});
