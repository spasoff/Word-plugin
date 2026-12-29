import { describe, expect, it } from 'vitest';
import { findEikAt, findEiks, isValidEik } from '../src/core/eik';

describe('isValidEik', () => {
  it.each([
    ['831902088', true],
    ['121830616', true],
    ['000695089', true],
    ['831902089', false],
    ['12345678', false],
    ['1234567890', false],
    ['83190208', false],
    ['abcdefghi', false],
  ])('%s -> %s', (eik, expected) => {
    expect(isValidEik(eik)).toBe(expected);
  });

  it('checks the four extra digits of a branch number', () => {
    // 1210007770016: first nine valid, branch part 0016 with checksum.
    const base = '831902088';
    const valid = [...Array(10)].map((_, i) => `${base}001${i}`).filter(isValidEik);
    expect(valid).toHaveLength(1);
  });
});

describe('findEiks', () => {
  it('finds stand-alone 9 and 13 digit numbers only', () => {
    const text = '„АЛФА“ ЕООД, ЕИК 831902088, тел. 0888123456, идентификатор 68134.512.271, сума 123456789,50';
    expect(findEiks(text).map((s) => s.eik)).toEqual(['831902088']);
  });

  it('skips a BG prefix', () => {
    const [span] = findEiks('ДДС № BG831902088.');
    expect(span).toMatchObject({ eik: '831902088', valid: true });
  });

  it('marks a wrong checksum', () => {
    expect(findEiks('ЕИК 831902089')[0].valid).toBe(false);
  });
});

describe('findEikAt', () => {
  const at = (marked: string) => {
    const offset = marked.indexOf('|');
    return findEikAt(marked.replace('|', ''), offset)?.eik ?? null;
  };

  it.each([
    ['„АЛФА“ ЕООД, ЕИК 8319|02088, със седалище', '831902088'],
    ['„АЛФА“ ЕООД, ЕИК 831902088|, със седалище', '831902088'],
    ['|„АЛФА“ ЕООД, ЕИК 831902088, със седалище', '831902088'],
    ['|„АЛФА“ ЕООД, БУЛСТАТ: 831902089, със седалище', '831902089'],
    ['|„АЛФА“ ЕООД, вписано под № 831902088 в регистъра', '831902088'],
    ['|няма номер тук, само 12345', null],
    ['ЕИК 831902088 и „БЕТА“ АД, ЕИК 12183|0616', '121830616'],
    ['ЕИК 831902088 и „БЕТА“ АД|, ЕИК 121830616', '121830616'],
  ])('%s -> %s', (marked, expected) => {
    expect(at(marked)).toBe(expected);
  });
});
