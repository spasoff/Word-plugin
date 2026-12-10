import { ConversionError, groupsOf3, isZero } from '../parse';

/** Grammatical gender of the counted noun: м.р., ж.р., ср.р. */
export type Gender = 'm' | 'f' | 'n';

const ONE: Record<Gender, string> = { m: 'един', f: 'една', n: 'едно' };
const TWO: Record<Gender, string> = { m: 'два', f: 'две', n: 'две' };
const UNITS = ['нула', '', '', 'три', 'четири', 'пет', 'шест', 'седем', 'осем', 'девет'];
const TEENS = [
  'десет', 'единадесет', 'дванадесет', 'тринадесет', 'четиринадесет',
  'петнадесет', 'шестнадесет', 'седемнадесет', 'осемнадесет', 'деветнадесет',
];
const TENS = [
  '', '', 'двадесет', 'тридесет', 'четиридесет',
  'петдесет', 'шестдесет', 'седемдесет', 'осемдесет', 'деветдесет',
];
const HUNDREDS = [
  '', 'сто', 'двеста', 'триста', 'четиристотин',
  'петстотин', 'шестстотин', 'седемстотин', 'осемстотин', 'деветстотин',
];

/** Higher scales: [singular, count form]. Index 2 = 10^6. All masculine. */
const SCALES: [string, string][] = [
  ['', ''],
  ['хиляда', 'хиляди'],
  ['милион', 'милиона'],
  ['милиард', 'милиарда'],
  ['трилион', 'трилиона'],
  ['квадрилион', 'квадрилиона'],
  ['квинтилион', 'квинтилиона'],
];

export function digitWord(d: number, gender: Gender = 'n'): string {
  if (d === 1) return ONE[gender];
  if (d === 2) return TWO[gender];
  return UNITS[d];
}

/** Words of a number 1..999, as separate components (hundreds, tens, units). */
function groupParts(n: number, gender: Gender): string[] {
  const parts: string[] = [];
  const h = Math.floor(n / 100);
  const rest = n % 100;
  if (h) parts.push(HUNDREDS[h]);
  if (rest >= 10 && rest < 20) parts.push(TEENS[rest - 10]);
  else {
    const t = Math.floor(rest / 10);
    const u = rest % 10;
    if (t) parts.push(TENS[t]);
    if (u) parts.push(digitWord(u, gender));
  }
  return parts;
}

/** "и" goes before the last component: "сто двадесет и пет", "сто и пет". */
function joinParts(parts: string[]): string {
  if (parts.length <= 1) return parts.join('');
  return parts.slice(0, -1).join(' ') + ' и ' + parts[parts.length - 1];
}

interface GroupWords { text: string; simple: boolean }

/**
 * Integer (as a digit string) in Bulgarian words.
 * Examples: 1250 -> "хиляда двеста и петдесет", 2005 -> "две хиляди и пет",
 * 1021000 -> "един милион двадесет и една хиляди".
 */
export function integerToWords(digits: string, gender: Gender = 'n'): string {
  digits = digits.replace(/^0+/, '');
  if (digits === '') return 'нула';
  const groups = groupsOf3(digits);
  if (groups.length > SCALES.length) {
    throw new ConversionError('Числото е твърде голямо. За дълги номера използвайте бутона „Идентификатор“.');
  }
  const words: GroupWords[] = [];
  for (let i = groups.length - 1; i >= 0; i--) {
    const g = groups[i];
    if (!g) continue;
    if (i === 0) {
      const parts = groupParts(g, gender);
      words.push({ text: joinParts(parts), simple: parts.length === 1 });
    } else if (i === 1) {
      if (g === 1) words.push({ text: 'хиляда', simple: true });
      else {
        const parts = groupParts(g, 'f');
        words.push({ text: joinParts(parts) + ' хиляди', simple: parts.length === 1 });
      }
    } else {
      const parts = groupParts(g, 'm');
      const noun = g === 1 ? SCALES[i][0] : SCALES[i][1];
      words.push({ text: joinParts(parts) + ' ' + noun, simple: parts.length === 1 });
    }
  }
  if (words.length > 1 && words[words.length - 1].simple) {
    const last = words.pop()!;
    return words.map((w) => w.text).join(' ') + ' и ' + last.text;
  }
  return words.map((w) => w.text).join(' ');
}

/* ---------- Ordinals: "първи", "двадесет и пета", "двехилядна" ---------- */

export type OrdinalForm = Gender | 'pl';

const ORDINAL_STEMS: Record<string, string> = {
  един: 'първ', два: 'втор', три: 'трет', четири: 'четвърт', пет: 'пет',
  шест: 'шест', седем: 'седм', осем: 'осм', девет: 'девет',
};
const ENDINGS: Record<OrdinalForm, string> = { m: 'и', f: 'а', n: 'о', pl: 'и' };

/** Stems ending in "н" (стотн, хилядн, милионн) take "-ен" in masculine: стотен, хиляден. */
function inflectN(stem: string, form: OrdinalForm): string {
  if (form === 'm') return stem.slice(0, -1) + 'ен';
  return stem + ENDINGS[form];
}

function hundredStem(word: string): string {
  if (word === 'сто') return 'стотн';
  if (word === 'двеста') return 'двестотн';
  if (word === 'триста') return 'тристотн';
  return word.replace(/стотин$/, 'стотн');
}

export function ordinalToWords(digits: string, form: OrdinalForm = 'm'): string {
  digits = digits.replace(/^0+/, '') || '0';
  if (digits === '0') return 'нулев' + (form === 'm' ? '' : ENDINGS[form]);
  const groups = groupsOf3(digits);
  // Exact thousands/millions: "двехилядна", "хиляден", "милионен".
  if (groups[0] === 0) {
    let scale = 1;
    while (groups[scale] === 0) scale++;
    if (scale > 2) throw new ConversionError('Поредното число е твърде голямо.');
    const count = groups[scale];
    const countWords = count === 1 ? '' : groupParts(count, scale === 1 ? 'f' : 'm').join('');
    const stem = countWords + (scale === 1 ? 'хилядн' : 'милионн');
    const above = digits.slice(0, Math.max(0, digits.length - (scale + 1) * 3));
    const prefix = isZero(above) ? '' : integerToWords(above + '0'.repeat((scale + 1) * 3), 'm') + ' ';
    return prefix + inflectN(stem, form);
  }
  const words = integerToWords(digits, 'm').split(' ');
  const last = words.pop()!;
  let ord: string;
  if (ORDINAL_STEMS[last]) ord = ORDINAL_STEMS[last] + ENDINGS[form];
  else if (last.endsWith('десет')) ord = last + ENDINGS[form];
  else ord = inflectN(hundredStem(last), form);
  return [...words, ord].join(' ');
}

/* ---------- Decimals: "сто двадесет и пет цяло и петдесет стотни" ---------- */

const FRACTION_UNITS: [string, string][] = [
  ['десета', 'десети'],
  ['стотна', 'стотни'],
  ['хилядна', 'хилядни'],
  ['десетохилядна', 'десетохилядни'],
  ['стохилядна', 'стохилядни'],
  ['милионна', 'милионни'],
];

export function decimalToWords(int: string, frac: string, gender: Gender = 'n'): string {
  if (!frac) return integerToWords(int, gender);
  if (frac.length > FRACTION_UNITS.length) {
    throw new ConversionError('Поддържат се до 6 знака след десетичната запетая.');
  }
  const numerator = frac.replace(/^0+/, '') || '0';
  const [one, many] = FRACTION_UNITS[frac.length - 1];
  const unit = numerator === '1' ? one : many;
  const fracWords = integerToWords(numerator, 'f');
  // Avoid a double "и": "нула цяло седемстотин четиридесет и една хилядни",
  // but "деветдесет и осем цяло и шестнадесет стотни".
  const joiner = fracWords.includes(' и ') ? ' цяло ' : ' цяло и ';
  return `${integerToWords(int, 'n')}${joiner}${fracWords} ${unit}`;
}
