/* global Word */
import {
  bracketed, convert, currencyAffixes, currencyName, findNumberAt, insertionOffset, isCurrency, isMeasure,
  percentAffixes, suggestKind, unitAffixes, unitParts,
  type CurrencyPosition, type CurrencyPrefix, type Kind, type Lang, type SignPosition, type UnitKind,
} from '../core';

/** Settings → Currency. */
export interface CurrencyOptions {
  prefix: CurrencyPrefix;
  /** The sign or code goes before or after the number. */
  position?: CurrencyPosition;
  /** Write the currency name after the brackets. */
  name: boolean;
}

/** Settings → Percent. */
export interface PercentOptions {
  /** Write "%" next to the number. */
  sign: boolean;
  position?: SignPosition;
  /** Write the word after the brackets instead of inside them: "15% (петнадесет) процента". */
  word: boolean;
}

/** Settings → Measure units, and Settings → Date: the short form after the number, the word after the brackets. */
export interface UnitOptions { abbr: boolean; word: boolean }

export interface ConvertOptions {
  currency?: CurrencyOptions;
  percent?: PercentOptions;
  units?: UnitOptions;
  date?: UnitOptions;
  /** Write the words in the brackets in italic. */
  italic?: boolean;
}

function isUnit(kind: Kind): kind is UnitKind {
  return kind === 'date' || isMeasure(kind);
}

/** The words for the brackets and the word that follows them ('' when it stays inside or is switched off). */
function parts(text: string, kind: Kind, lang: Lang, options: ConvertOptions): { words: string; outside: string } {
  const full = convert(text, kind, lang);
  if (kind === 'percent' && options.percent?.word) {
    const p = unitParts(text, kind, lang);
    return { words: p.number, outside: p.unit };
  }
  if (isMeasure(kind) && options.units?.word) {
    const p = unitParts(text, kind, lang);
    return { words: p.number, outside: p.unit };
  }
  if (kind === 'date' && options.date?.word) return { words: full, outside: unitParts(text, kind, lang).unit };
  return { words: full, outside: '' };
}

export interface Target {
  /** The text to convert: the selection, or the number under the cursor. */
  text: string;
  /** Words after the number under the cursor, to recognise a unit ("евро", "кв.м."). */
  after: string;
  /** Where the number under the cursor ends is unclear ("13 125"): the user must select it. */
  ambiguous?: boolean;
  /** When ambiguous: only the group under the cursor ("125"), offered as the second choice. */
  narrow?: string;
}

export const AMBIGUOUS_MESSAGE = {
  bg: (t: string) => `Не е ясно дали „${t}“ е едно число. Маркирайте го точно.`,
  en: (t: string) => `It is unclear whether "${t}" is one number. Please select it exactly.`,
};

/** Longest text Word's search API accepts. */
const MAX_SEARCH = 255;

function occurrencesBefore(haystack: string, needle: string): number {
  let count = 0;
  for (let i = haystack.indexOf(needle); i >= 0; i = haystack.indexOf(needle, i + needle.length)) count++;
  return count;
}

async function findInParagraph(
  ctx: Word.RequestContext, paragraph: Word.Paragraph, paragraphText: string, text: string, start: number,
): Promise<Word.Range | null> {
  if (text.length > MAX_SEARCH) return null;
  const found = paragraph.search(text, { matchCase: true, matchWildcards: false });
  found.load('items');
  await ctx.sync();
  const index = occurrencesBefore(paragraphText.slice(0, start), text);
  return found.items[index] ?? found.items[0] ?? null;
}

interface Located { range: Word.Range; text: string; after: string; ambiguous?: boolean; narrow?: string; choices?: () => Promise<{ all: Word.Range | null; narrow: Word.Range | null }> }

/**
 * What to convert: the selection if there is one, otherwise the number the cursor is in or
 * touching (see findNumberAt). Returns null when there is nothing to convert.
 */
async function locate(ctx: Word.RequestContext): Promise<Located | null> {
  const selection = ctx.document.getSelection();
  selection.load('text,isEmpty');
  await ctx.sync();
  if (!selection.isEmpty && selection.text.trim()) return { range: selection, text: selection.text, after: '' };

  const paragraph = selection.paragraphs.getFirst();
  const before = paragraph.getRange(Word.RangeLocation.start).expandTo(selection.getRange(Word.RangeLocation.start));
  paragraph.load('text');
  before.load('text');
  await ctx.sync();

  const span = findNumberAt(paragraph.text, before.text.length);
  if (!span) return null;
  if (span.ambiguous) {
    const narrow = span.narrow;
    return {
      range: selection, text: span.text, after: span.after, ambiguous: true, narrow: narrow?.text,
      choices: async () => ({
        all: await findInParagraph(ctx, paragraph, paragraph.text, span.text, span.start),
        narrow: narrow ? await findInParagraph(ctx, paragraph, paragraph.text, narrow.text, narrow.start) : null,
      }),
    };
  }
  const range = await findInParagraph(ctx, paragraph, paragraph.text, span.text, span.start);
  if (!range) return null;
  return { range, text: span.text, after: span.after };
}

/** Selects one of the two readings of an ambiguous number: the whole "13 125" or just "125". */
export async function selectChoice(which: 'all' | 'narrow'): Promise<void> {
  await Word.run(async (ctx) => {
    const target = await locate(ctx);
    if (!target?.choices) return;
    const ranges = await target.choices();
    const range = ranges[which];
    if (range) {
      range.select();
      await ctx.sync();
    }
  });
}

export async function readTarget(): Promise<Target> {
  return Word.run(async (ctx) => {
    const target = await locate(ctx);
    return target
      ? { text: target.text, after: target.after, ambiguous: target.ambiguous, narrow: target.narrow }
      : { text: '', after: '' };
  });
}

/** The paragraph text before and after a range, to see a sign, a unit or a word already written next to the number. */
async function textAround(
  ctx: Word.RequestContext, range: Word.Range,
): Promise<{ before: string; after: string; afterRange: Word.Range | null }> {
  try {
    const first = range.paragraphs.getFirst();
    const last = range.paragraphs.getLast();
    const before = first.getRange(Word.RangeLocation.start).expandTo(range.getRange(Word.RangeLocation.start));
    const after = range.getRange(Word.RangeLocation.end).expandTo(last.getRange(Word.RangeLocation.end));
    before.load('text');
    after.load('text');
    await ctx.sync();
    return { before: before.text, after: after.text, afterRange: after };
  } catch {
    return { before: '', after: '', afterRange: null };
  }
}

/** What the pane shows before applying: "(words)", plus the word that goes after the brackets. */
export function preview(text: string, kind: Kind, lang: Lang, options: ConvertOptions = {}): string {
  const { words, outside } = parts(text, kind, lang, options);
  return outside ? `(${words}) ${outside}` : `(${words})`;
}

export function suggestion(target: Target, lastKind: Kind | undefined, lang: Lang): Kind {
  return suggestKind(target.text, lastKind, lang, target.after);
}

/**
 * Converts the selected number, or the number under the cursor, and inserts " (words)" right
 * after it, notarial style: "39 024,83 евро" -> "39 024,83 (тридесет и девет хиляди … евроцента) евро".
 * Depending on `options`, a sign, code or short form is added next to the number and a word after
 * the brackets: "15% (петнадесет) процента", "5 дка (пет) декара", "10.12.2026 г. (…) година".
 * Leaves the cursor after what was inserted. `kind` may be a function of the target, for "Apply".
 */
export async function convertTarget(
  kind: Kind | ((t: Target) => Kind), lang: Lang, options: ConvertOptions = {},
): Promise<Kind> {
  return Word.run(async (ctx) => {
    const target = await locate(ctx);
    if (!target) {
      throw new Error(lang === 'bg'
        ? 'Сложете курсора върху число или го маркирайте.'
        : 'Put the cursor on a number or select it.');
    }
    if (target.ambiguous) throw new Error(AMBIGUOUS_MESSAGE[lang](target.text));
    const { text, range } = target;
    const chosen = typeof kind === 'function' ? kind(target) : kind;
    let { words, outside } = parts(text, chosen, lang, options);
    const { currency, percent } = options;

    // Find the part that ends right after the number (before a unit such as "евро").
    const offset = insertionOffset(text);
    const lead = text.length - text.trimStart().length;
    const numberText = text.slice(lead, offset);
    let anchor: Word.Range = range;
    let narrowed = offset === text.length && lead === 0;
    if (!narrowed) {
      if (numberText.length > MAX_SEARCH) throw new Error('Selection is too long.');
      const found = range.search(numberText, { matchCase: true, matchWildcards: false });
      found.load('items');
      await ctx.sync();
      if (found.items.length) {
        anchor = found.items[0];
        narrowed = true;
      }
    }

    let affixes = { prefix: '', marker: '', suffix: '' };
    // Where the brackets go: after the number, or after a unit already written behind it.
    let bracketsAfter = anchor;
    const unitOptions = chosen === 'date' ? options.date : options.units;
    const wanted = chosen === 'percent' ? !!percent && (percent.sign || percent.word)
      : isCurrency(chosen) ? !!currency && (currency.prefix !== 'none' || currency.name)
        : isUnit(chosen) && !!unitOptions && (unitOptions.abbr || unitOptions.word);
    if (wanted) {
      const around = await textAround(ctx, anchor);
      // When the number could not be narrowed down, the anchor is the whole selection.
      const before = around.before + (narrowed ? '' : text.slice(0, lead));
      const after = (narrowed ? '' : text.slice(offset)) + around.after;
      if (chosen === 'percent' && percent) {
        affixes = percentAffixes({
          sign: percent.sign, position: percent.position, word: outside, number: numberText, before, after,
        });
      } else if (isCurrency(chosen) && currency) {
        affixes = currencyAffixes({
          kind: chosen,
          prefix: currency.prefix,
          position: currency.position,
          name: currency.name ? currencyName(text, chosen, lang) : '',
          number: numberText,
          before,
          after,
        });
      } else if (isUnit(chosen) && unitOptions) {
        const unit = unitAffixes({
          kind: chosen, abbr: unitOptions.abbr ? unitParts(text, chosen, lang).abbr : '', word: outside, after,
        });
        affixes = { prefix: '', marker: unit.marker, suffix: unit.suffix };
        if (unit.skip) {
          // "125 кв.м." -> "125 кв.м. (…) квадратни метра": the brackets go after the unit that is there.
          const written = narrowed && around.afterRange && unit.skip.trim().length <= MAX_SEARCH
            ? around.afterRange.search(unit.skip.trim(), { matchCase: true, matchWildcards: false })
            : null;
          written?.load('items');
          await ctx.sync();
          if (written?.items.length) {
            bracketsAfter = written.items[0];
          } else {
            // Could not get behind it: keep the old layout, "125 (… квадратни метра) кв.м.".
            words = convert(text, chosen, lang);
            affixes.suffix = '';
          }
        }
      }
    }

    if (affixes.prefix) anchor.insertText(affixes.prefix, Word.InsertLocation.before);
    let last: Word.Range;
    if (options.italic) {
      // Only the words are italic; the brackets and what follows keep the document's own look.
      const open = bracketsAfter.insertText(`${affixes.marker} (`, Word.InsertLocation.after);
      last = open.insertText(')', Word.InsertLocation.after);
      open.insertText(words, Word.InsertLocation.after).font.italic = true;
    } else {
      last = bracketsAfter.insertText(affixes.marker + bracketed(words), Word.InsertLocation.after);
    }
    if (affixes.suffix) last = last.insertText(affixes.suffix, Word.InsertLocation.after);
    last.select(Word.SelectionMode.end);
    await ctx.sync();
    return chosen;
  });
}
