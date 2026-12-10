import { ConversionError, groupsOf3 } from '../parse';

const ONES = [
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine',
  'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen',
  'seventeen', 'eighteen', 'nineteen',
];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const SCALES = ['', 'thousand', 'million', 'billion', 'trillion', 'quadrillion', 'quintillion'];

export function digitWord(d: number): string {
  return ONES[d];
}

function under100(n: number): string {
  if (n < 20) return ONES[n];
  const t = TENS[Math.floor(n / 10)];
  return n % 10 ? `${t}-${ONES[n % 10]}` : t;
}

function group(n: number): string {
  const h = Math.floor(n / 100);
  const rest = n % 100;
  if (!h) return under100(rest);
  return rest ? `${ONES[h]} hundred and ${under100(rest)}` : `${ONES[h]} hundred`;
}

/** British style, as used in EU legal English: 1005 -> "one thousand and five". */
export function integerToWords(digits: string): string {
  digits = digits.replace(/^0+/, '');
  if (!digits) return 'zero';
  const groups = groupsOf3(digits);
  if (groups.length > SCALES.length) {
    throw new ConversionError('The number is too large. Use the ID button for long numbers.');
  }
  const words: string[] = [];
  for (let i = groups.length - 1; i >= 0; i--) {
    if (!groups[i]) continue;
    words.push(group(groups[i]) + (i ? ' ' + SCALES[i] : ''));
  }
  if (groups.length > 1 && groups[0] > 0 && groups[0] < 100) {
    const last = words.pop()!;
    return words.join(' ') + ' and ' + last;
  }
  return words.join(' ');
}

const IRREGULAR: Record<string, string> = {
  one: 'first', two: 'second', three: 'third', five: 'fifth',
  eight: 'eighth', nine: 'ninth', twelve: 'twelfth',
};

export function ordinalToWords(digits: string): string {
  const words = integerToWords(digits);
  return words.replace(/([a-z]+)$/, (w) => {
    if (IRREGULAR[w]) return IRREGULAR[w];
    if (w.endsWith('y')) return w.slice(0, -1) + 'ieth';
    return w + 'th';
  });
}

/** 12.5 -> "twelve point five"; digits after the point are read one by one. */
export function decimalToWords(int: string, frac: string): string {
  const base = integerToWords(int);
  if (!frac) return base;
  return `${base} point ${[...frac].map((d) => ONES[+d]).join(' ')}`;
}
