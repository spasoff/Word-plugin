/* global Word */
import { bracketed, convert, findNumberAt, insertionOffset, suggestKind, type Kind, type Lang } from '../core';
import { findEikAt, findEiks, type EikSpan } from '../core/eik';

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

export function preview(text: string, kind: Kind, lang: Lang): string {
  return convert(text, kind, lang);
}

export function suggestion(target: Target, lastKind: Kind | undefined, lang: Lang): Kind {
  return suggestKind(target.text, lastKind, lang, target.after);
}

/**
 * Converts the selected number, or the number under the cursor, and inserts " (words)" right
 * after it, notarial style: "39 024,83 евро" -> "39 024,83 (тридесет и девет хиляди … евроцента) евро".
 * Leaves the cursor after the closing bracket. `kind` may be a function of the target, for "Apply".
 */
export async function convertTarget(kind: Kind | ((t: Target) => Kind), lang: Lang): Promise<Kind> {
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
    const words = convert(text, chosen, lang);

    // Find the part that ends right after the number (before a unit such as "евро").
    const offset = insertionOffset(text);
    const lead = text.length - text.trimStart().length;
    const numberText = text.slice(lead, offset);
    let anchor: Word.Range = range;
    if (offset < text.length || lead > 0) {
      if (numberText.length > MAX_SEARCH) throw new Error('Selection is too long.');
      const found = range.search(numberText, { matchCase: true, matchWildcards: false });
      found.load('items');
      await ctx.sync();
      if (found.items.length) anchor = found.items[0];
    }

    const inserted = anchor.insertText(bracketed(words), Word.InsertLocation.after);
    inserted.select(Word.SelectionMode.end);
    await ctx.sync();
    return chosen;
  });
}

/** A company number found in the document, with the paragraph it stands in. */
export interface EikTarget extends EikSpan { paragraph: string }

/**
 * The ЕИК to check: a number inside the selection, otherwise the one at the cursor or written
 * after "ЕИК" / "БУЛСТАТ" in the cursor's paragraph. Null when there is none.
 */
export async function readEik(): Promise<EikTarget | null> {
  return Word.run(async (ctx) => {
    const selection = ctx.document.getSelection();
    const paragraph = selection.paragraphs.getFirst();
    const before = paragraph.getRange(Word.RangeLocation.start).expandTo(selection.getRange(Word.RangeLocation.start));
    selection.load('text,isEmpty');
    paragraph.load('text');
    before.load('text');
    await ctx.sync();
    if (!selection.isEmpty) {
      const inSelection = findEiks(selection.text);
      const pick = inSelection.find((s) => s.valid) ?? inSelection[0];
      if (pick) return { ...pick, paragraph: paragraph.text };
    }
    const span = findEikAt(paragraph.text, before.text.length);
    return span ? { ...span, paragraph: paragraph.text } : null;
  });
}

/** Puts text at the cursor (after the selection, which is kept) and leaves the cursor behind it. */
export async function insertAtCursor(text: string): Promise<void> {
  await Word.run(async (ctx) => {
    const inserted = ctx.document.getSelection().insertText(text, Word.InsertLocation.after);
    inserted.select(Word.SelectionMode.end);
    await ctx.sync();
  });
}
