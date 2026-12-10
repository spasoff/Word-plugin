import { describe, expect, it } from 'vitest';
import { insertionOffset } from '../src/core';

const at = (text: string) => text.slice(0, insertionOffset(text));

describe('insertionOffset', () => {
  it.each([
    ['98,16', '98,16'],
    ['98,16 ', '98,16'],
    ['39 024,83 евро', '39 024,83'],
    ['$1000', '$1000'],
    ['1000 USD', '1000'],
    ['0,741 %', '0,741 %'],
    ['25%', '25%'],
    ['42А', '42А'],
    ['42 А', '42 А'],
    ['10.12.2026 г.', '10.12.2026'],
    ['125 кв.м.', '125'],
    ['3 м', '3'],
    ['III', 'III'],
    ['68134.512.271.1.13', '68134.512.271.1.13'],
    ['5/6', '5/6'],
  ])('%s -> %s', (text, prefix) => {
    expect(at(text)).toBe(prefix);
  });
});
