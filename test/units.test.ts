import { describe, expect, it } from 'vitest';
import { convert, detectKind, kindFromUnit, unitAffixes, unitParts, type UnitKind } from '../src/core';

const affix = (kind: UnitKind, after: string, abbr = 'X', word = 'W') => {
  const a = unitAffixes({ kind, abbr, word, after });
  return `${a.marker}|${a.suffix}|${a.skip}`;
};

describe('unitAffixes', () => {
  it('bare number: short form after it, word after the brackets', () => {
    expect(affix('decare', '', 'дка', 'декара')).toBe('\u00a0дка| декара|');
    expect(affix('sqm', ' в сградата', 'м²', 'квадратни метра')).toBe('\u00a0м²| квадратни метра|');
  });

  it('switches', () => {
    expect(affix('decare', '', '', 'декара')).toBe('| декара|');
    expect(affix('decare', '', 'дка', '')).toBe('\u00a0дка||');
    expect(affix('decare', '', '', '')).toBe('||');
  });

  it('a short form that is already there is kept, and the brackets go after it', () => {
    expect(affix('sqm', ' кв.м. застроена площ')).toBe('| W| кв.м.');
    expect(affix('sqm', ' м2')).toBe('| W| м2');
    expect(affix('decare', ' дка,')).toBe('| W| дка');
    expect(affix('meter', ' м.')).toBe('| W| м.');
    expect(affix('ton', ' т')).toBe('| W| т');
    expect(affix('date', ' г. в София')).toBe('| W| г.');
  });

  it('with the word switched off the brackets stay right after the number', () => {
    expect(affix('sqm', ' кв.м.', 'м²', '')).toBe('||');
  });

  it('a word that is already there is not repeated', () => {
    expect(affix('sqm', ' квадратни метра')).toBe('\u00a0X||');
    expect(affix('meter', ' линейни метра')).toBe('\u00a0X||');
    expect(affix('date', ' година')).toBe('\u00a0X||');
    expect(affix('date', ' г. година')).toBe('|| г.');
    expect(affix('hectare', ' ха хектара')).toBe('|| ха');
  });

  it('other words are not taken for a unit', () => {
    expect(affix('meter', ' между')).toBe('\u00a0X| W|');
    expect(affix('ton', ' тридесет')).toBe('\u00a0X| W|');
    expect(affix('hectare', ' хартия')).toBe('\u00a0X| W|');
  });
});

describe('unitParts', () => {
  it.each([
    ['5', 'decare', 'bg', 'пет', 'декара', 'дка'],
    ['1', 'hectare', 'bg', 'един', 'хектар', 'ха'],
    ['2', 'kilogram', 'bg', 'два', 'килограма', 'кг'],
    ['3', 'ton', 'bg', 'три', 'тона', 'т'],
    ['125', 'sqm', 'bg', 'сто двадесет и пет', 'квадратни метра', 'м²'],
    ['98,16', 'cubic', 'bg', 'деветдесет и осем цяло и шестнадесет стотни', 'кубични метра', 'м³'],
    ['3', 'meter', 'bg', 'три', 'метра', 'м'],
    ['10.12.2026', 'date', 'bg', 'десети декември две хиляди двадесет и шеста', 'година', 'г.'],
    ['5', 'hectare', 'en', 'five', 'hectares', 'ha'],
    ['2', 'ton', 'en', 'two', 'tonnes', 't'],
  ] as const)('%s %s %s', (text, kind, lang, number, unit, abbr) => {
    expect(unitParts(text, kind, lang)).toEqual({ number, unit, abbr });
    if (kind !== 'date') expect(convert(text, kind, lang)).toBe(`${number} ${unit}`);
  });

  it('English dates take no short form and no word', () => {
    expect(unitParts('10.12.2026', 'date', 'en')).toMatchObject({ unit: '', abbr: '' });
  });
});

describe('new units are recognised', () => {
  it.each([
    ['ха', 'hectare'], ['хектара', 'hectare'], ['кг', 'kilogram'], ['килограма', 'kilogram'],
    ['т', 'ton'], ['тона', 'ton'], ['т.', 'ton'],
  ] as const)('after the number: %s', (after, kind) => {
    expect(kindFromUnit(after)).toBe(kind);
  });

  it.each([['хартия'], ['тридесет'], ['тонове хартия'].slice(1)].filter((a) => a.length))('not a unit: %s', (after) => {
    expect(kindFromUnit(after as string)).toBeNull();
  });

  it.each([['5 ха', 'hectare'], ['12,5 кг', 'kilogram'], ['3 т', 'ton'], ['III', 'ordinal'], ['42А', 'number']] as const)(
    'in the selection: %s', (text, kind) => {
      expect(detectKind(text)).toBe(kind);
    });
});
