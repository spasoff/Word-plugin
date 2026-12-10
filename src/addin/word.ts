/* global Word */
import { bracketed, convert, insertionOffset, suggestKind, type Kind, type Lang } from '../core';

export interface Selection {
  text: string;
}

/** Longest text Word's search API accepts. */
const MAX_SEARCH = 255;

export async function readSelection(): Promise<Selection> {
  return Word.run(async (ctx) => {
    const range = ctx.document.getSelection();
    range.load('text');
    await ctx.sync();
    return { text: range.text };
  });
}

export function preview(text: string, kind: Kind, lang: Lang): string {
  return convert(text, kind, lang);
}

export function suggestion(text: string, lastKind: Kind | undefined, lang: Lang): Kind {
  return suggestKind(text, lastKind, lang);
}

/**
 * Converts the selected number and inserts " (words)" right after it, notarial style:
 * "39 024,83 евро" -> "39 024,83 (тридесет и девет хиляди … евроцента) евро".
 * Leaves the cursor after the closing bracket. Returns the inserted words.
 */
export async function convertSelection(kind: Kind, lang: Lang): Promise<string> {
  return Word.run(async (ctx) => {
    const selection = ctx.document.getSelection();
    selection.load('text');
    await ctx.sync();

    const text = selection.text;
    if (!text.trim()) throw new Error(lang === 'bg' ? 'Маркирайте число в документа.' : 'Select a number in the document.');
    const words = convert(text, kind, lang);

    // Find the part of the selection that ends right after the number.
    const offset = insertionOffset(text);
    const lead = text.length - text.trimStart().length;
    const numberText = text.slice(lead, offset);
    let anchor: Word.Range = selection;
    if (offset < text.length || lead > 0) {
      if (numberText.length > MAX_SEARCH) throw new Error('Selection is too long.');
      const found = selection.search(numberText, { matchCase: true, matchWildcards: false });
      found.load('items');
      await ctx.sync();
      if (found.items.length) anchor = found.items[0];
    }

    const inserted = anchor.insertText(bracketed(words), Word.InsertLocation.after);
    inserted.select(Word.SelectionMode.end);
    await ctx.sync();
    return words;
  });
}
