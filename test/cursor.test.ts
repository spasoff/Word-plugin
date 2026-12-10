import { describe, expect, it } from 'vitest';
import { findNumberAt, suggestKind } from '../src/core';

/** "|" marks the cursor. */
function at(marked: string) {
  const offset = marked.indexOf('|');
  return findNumberAt(marked.replace('|', ''), offset);
}

describe('findNumberAt', () => {
  it.each([
    ['площ от 98,1|6 квадратни метра', '98,16'],
    ['площ от |98,16 квадратни метра', '98,16'],
    ['площ от 98,16| квадратни метра', '98,16'],
    ['в размер на 39 0|24,83 евро', '39 024,83'],
    ['в размер на 3|9 024,83 евро', '39 024,83'],
    ['в размер на 39 024,8|3 евро', '39 024,83'],
    ['общо 1 250 0|00 лева', '1 250 000'],
    ['етаж 5| (пет)', '5'],
    ['номера 13, 1|4, 21', '14'],
    ['дробно 12, |5 не е', '5'],
    ['идентификатор 68134.5|12.271.1.13 по', '68134.512.271.1.13'],
    ['Днес, 10.12.20|26 година', '10.12.2026'],
    ['общо 5/|6 идеални части', '5/6'],
    ['в 14:3|0 часа', '14:30'],
    ['цена $10|00 днес', '$1000'],
    ['0,74|1 % общи части', '0,741 %'],
    ['25|% от', '25%'],
    ['блок № 4|2А, вход', '42А'],
    ['5м тръба', null],
    ['парцел I|II от', 'III'],
    ['няма числа тук', null],
  ])('%s -> %s', (marked, expected) => {
    expect(at(marked)?.text ?? null).toBe(expected);
  });

  it.each([
    ['апартамент 1|3 125 кв', true],
    ['сума 39 0|24 днес', true],
    ['сума 39 0|24 евро', false],
    ['сума 39 0|24,83 днес', false],
    ['общо 1 2|50 000 днес', false],
    ['етаж 5|', false],
  ])('ambiguous: %s -> %s', (marked, ambiguous) => {
    expect(at(marked)?.ambiguous).toBe(ambiguous);
  });

  it('offers the group under the cursor when ambiguous', () => {
    expect(at('апартамент 13 1|25 кв')?.narrow?.text).toBe('125');
    expect(at('апартамент 1|3 125 кв')?.narrow?.text).toBe('13');
    expect(at('сума 39 0|24,83 днес')?.narrow).toBeUndefined();
  });

  it('keeps the unit words for detection', () => {
    expect(at('площ 98,1|6 квадратни метра, при')?.after).toBe('квадратни метра,');
  });
});

describe('suggestKind with the unit after the number', () => {
  it.each([
    ['39 024,83', 'евро, съгласно', 'eur'],
    ['98,16', 'квадратни метра', 'sqm'],
    ['3,15', 'кв.м.', 'sqm'],
    ['100', 'лв.', 'bgn'],
    ['5', '(пет), апартамент', 'number'],
    ['12', 'кубични метра', 'cubic'],
    ['3', 'м', 'meter'],
  ] as const)('%s %s -> %s', (text, after, kind) => {
    expect(suggestKind(text, undefined, 'bg', after)).toBe(kind);
  });
});
