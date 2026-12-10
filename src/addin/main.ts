/* global Office */
import './taskpane.css';
import { ConversionError, type Kind } from '../core';
import { APPLY_ACTION, FORMATS, TOGGLE_LANG_ACTION } from './formats';
import { state } from './state';
import { convertSelection, preview, readSelection, suggestion } from './word';

const UI = {
  bg: {
    title: 'Цифри с думи',
    hint: 'Маркирайте число в документа.',
    suggestion: 'Предложение',
    apply: 'Приложи',
    shortcut: 'или Ctrl+Alt+Shift+A',
    formats: 'Всички формати',
    done: 'Добавено.',
    lang: 'Език на думите',
  },
  en: {
    title: 'Numbers to words',
    hint: 'Select a number in the document.',
    suggestion: 'Suggestion',
    apply: 'Apply',
    shortcut: 'or Ctrl+Alt+Shift+A',
    formats: 'All formats',
    done: 'Inserted.',
    lang: 'Language of the words',
  },
};

let currentText = '';
let currentKind: Kind | undefined;

function $(id: string): HTMLElement {
  return document.getElementById(id)!;
}

function message(err: unknown): string {
  if (err instanceof ConversionError || err instanceof Error) return err.message;
  return String(err);
}

/** Runs a conversion from the ribbon, a shortcut or the pane, and remembers the format. */
async function run(kind: Kind): Promise<void> {
  try {
    await convertSelection(kind, state.lang);
    state.lastKind = kind;
    setStatus(UI[state.lang].done, false);
  } catch (err) {
    setStatus(message(err), true);
    throw err;
  }
}

async function applySuggestion(): Promise<void> {
  const { text } = await readSelection();
  await run(suggestion(text, state.lastKind, state.lang));
}

function setStatus(text: string, isError: boolean): void {
  const el = document.getElementById('status');
  if (!el) return;
  el.textContent = text;
  el.className = isError ? 'status error' : 'status';
}

/** Ribbon buttons and keyboard shortcuts call these by id (manifest.xml, shortcuts.json). */
function registerActions(): void {
  const wrap = (fn: () => Promise<void>) => async (event?: Office.AddinCommands.Event) => {
    try {
      await fn();
    } catch {
      /* status already shown */
    } finally {
      event?.completed();
    }
  };
  for (const f of FORMATS) Office.actions.associate(f.action, wrap(() => run(f.kind)));
  Office.actions.associate(APPLY_ACTION, wrap(applySuggestion));
  Office.actions.associate(TOGGLE_LANG_ACTION, wrap(async () => {
    state.lang = state.lang === 'bg' ? 'en' : 'bg';
  }));
}

/* ---------- Task pane ---------- */

function renderStatic(): void {
  const t = UI[state.lang];
  $('title').textContent = t.title;
  $('suggestion-label').textContent = t.suggestion;
  $('apply').textContent = t.apply;
  $('shortcut').textContent = t.shortcut;
  $('formats-label').textContent = t.formats;
  $('lang-label').textContent = t.lang;
  document.querySelectorAll<HTMLButtonElement>('[data-lang]').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.lang === state.lang));
  });
  const grid = $('formats');
  grid.replaceChildren(
    ...FORMATS.map((f) => {
      const b = document.createElement('button');
      b.className = 'format';
      b.dataset.kind = f.kind;
      b.title = f.key ? `Ctrl+Alt+Shift+${f.key}` : '';
      const img = document.createElement('img');
      img.src = `assets/${f.icon}-32.png`;
      img.alt = '';
      const span = document.createElement('span');
      span.textContent = f.label[state.lang];
      b.append(img, span);
      b.addEventListener('click', () => { void run(f.kind).then(refresh, () => undefined); });
      return b;
    }),
  );
}

function renderSuggestion(): void {
  const t = UI[state.lang];
  const select = $('kind') as HTMLSelectElement;
  select.replaceChildren(
    ...FORMATS.map((f) => new Option(f.label[state.lang], f.kind, false, f.kind === currentKind)),
  );
  const out = $('preview');
  const apply = $('apply') as HTMLButtonElement;
  if (!currentText.trim() || !currentKind) {
    $('selected').textContent = '';
    out.textContent = t.hint;
    out.className = 'preview empty';
    apply.disabled = true;
    return;
  }
  $('selected').textContent = currentText.trim();
  try {
    out.textContent = `(${preview(currentText, currentKind, state.lang)})`;
    out.className = 'preview';
    apply.disabled = false;
  } catch (err) {
    out.textContent = message(err);
    out.className = 'preview error';
    apply.disabled = true;
  }
}

async function refresh(): Promise<void> {
  try {
    const { text } = await readSelection();
    currentText = text.length > 500 ? '' : text;
  } catch {
    currentText = '';
  }
  currentKind = currentText.trim() ? suggestion(currentText, state.lastKind, state.lang) : undefined;
  renderSuggestion();
}

function initPane(): void {
  if (!document.getElementById('app')) return;
  renderStatic();
  renderSuggestion();
  ($('kind') as HTMLSelectElement).addEventListener('change', (e) => {
    currentKind = (e.target as HTMLSelectElement).value as Kind;
    renderSuggestion();
  });
  $('apply').addEventListener('click', () => {
    if (currentKind) void run(currentKind).then(refresh, () => undefined);
  });
  // Enter applies while the pane has focus.
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !(e.target instanceof HTMLSelectElement) && currentKind) {
      e.preventDefault();
      void run(currentKind).then(refresh, () => undefined);
    }
  });
  document.querySelectorAll<HTMLButtonElement>('[data-lang]').forEach((b) => {
    b.addEventListener('click', () => { state.lang = b.dataset.lang as 'bg' | 'en'; });
  });
  state.onChange(() => {
    renderStatic();
    void refresh();
  });
  Office.context.document.addHandlerAsync(Office.EventType.DocumentSelectionChanged, () => {
    void refresh();
  });
  void refresh();
}

Office.onReady(() => {
  registerActions();
  initPane();
});

