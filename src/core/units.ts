import type { Kind } from './types';

/** Units that follow one rule: "5 дка (пет) декара" – abbreviation, words in brackets, full word. */
export type MeasureKind = 'meter' | 'sqm' | 'cubic' | 'decare' | 'hectare' | 'kilogram' | 'ton';
export const MEASURE_KINDS: MeasureKind[] = ['meter', 'sqm', 'cubic', 'decare', 'hectare', 'kilogram', 'ton'];

export function isMeasure(kind: Kind): kind is MeasureKind {
  return (MEASURE_KINDS as Kind[]).includes(kind);
}

/** Kinds that can have a short form after the number and a full word after the brackets. */
export type UnitKind = MeasureKind | 'date';

const END = '(?![A-Za-zА-Яа-я0-9²³])';

/** A short form already written after the number, in Bulgarian or English. */
const ABBR: Record<UnitKind, RegExp> = {
  meter: new RegExp(`^(л\\.?\\s?м\\.?|[мm]\\.?)${END}`, 'i'),
  sqm: new RegExp(`^(кв\\.?\\s?м\\.?|sq\\.?\\s?m\\.?|[мm][2²])${END}`, 'i'),
  cubic: new RegExp(`^(куб\\.?\\s?м\\.?|cu\\.?\\s?m\\.?|[мm][3³])${END}`, 'i'),
  decare: new RegExp(`^(дка|daa)\\.?${END}`, 'i'),
  hectare: new RegExp(`^(ха|ha)\\.?${END}`, 'i'),
  kilogram: new RegExp(`^(кг|kg)\\.?${END}`, 'i'),
  ton: new RegExp(`^[тt]\\.?${END}`, 'i'),
  date: new RegExp(`^г(од)?\\.${END}`, 'i'),
};

/** The full word already written after the number. */
const WORD: Record<UnitKind, RegExp> = {
  meter: /^((линейн|linear)\S*\s+)?(метър|метра|метри|metres?|meters?)/i,
  sqm: /^(квадратн|square)/i,
  cubic: /^(кубич|кубическ|cubic)/i,
  decare: /^(декар|decare)/i,
  hectare: /^(хектар|hectare)/i,
  kilogram: /^(килограм|kilogram)/i,
  ton: /^(тон(а|ове)?(?![А-Яа-я])|tonnes?|tons?)/i,
  date: /^(година|year)/i,
};

const NBSP = '\u00a0';

export interface UnitInput {
  kind: UnitKind;
  /** The short form to write after the number ("дка", "м²", "г."), or '' to write none. */
  abbr: string;
  /** The full word to write after the brackets ("декара", "година"), or '' to write none. */
  word: string;
  /** Paragraph text after the number. */
  after: string;
}

/**
 * What to add around "number (words)" for a unit or a date: `marker` goes right after the number
 * and `suffix` after the closing bracket. A short form or a word already written after the number
 * is not added again. When a short form is already there and the word goes after the brackets,
 * `skip` is that short form as written (with the space before it): the brackets go after it,
 * "125 кв.м." -> "125 кв.м. (сто двадесет и пет) квадратни метра".
 */
export function unitAffixes(input: UnitInput): { marker: string; suffix: string; skip: string } {
  const lead = input.after.match(/^\s*/)![0];
  const rest = input.after.slice(lead.length);
  const abbr = rest.match(ABBR[input.kind]);
  const afterAbbr = abbr ? rest.slice(abbr[0].length).trimStart() : rest;
  const named = WORD[input.kind].test(afterAbbr);
  return {
    marker: input.abbr && !abbr ? NBSP + input.abbr : '',
    suffix: input.word && !named ? ` ${input.word}` : '',
    skip: abbr && input.word ? lead + abbr[0] : '',
  };
}
