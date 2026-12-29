/* global Office */
import './taskpane.css';
import {
  CURRENCIES, CURRENCY_POSITIONS, CURRENCY_PREFIXES, ConversionError,
  SIGN_POSITIONS, type CurrencyPosition, type CurrencyPrefix, type Kind, type Lang, type SignPosition,
} from '../core';
import { APPLY_ACTION, FORMATS, LANG_ACTIONS, RIBBON, TOGGLE_LANG_ACTION, defaultShortcuts, formatOf } from './formats';
import { comboFromEvent, conflicts, currentShortcuts, saveShortcuts, shortcutsSupported } from './shortcuts';
import { state, type DefaultKind } from './state';
import {
  AMBIGUOUS_MESSAGE, convertTarget, preview, readTarget, selectChoice, suggestion, type ConvertOptions, type Target,
} from './word';

declare const __BUILD__: string;

/**
 * Word (especially on Mac) can keep serving an old taskpane.html from its cache. Compare our
 * build with the one on the server and reload with a cache-busting URL when they differ.
 * Returns true when a reload was started.
 */
async function reloadIfOutdated(): Promise<boolean> {
  if (__BUILD__.startsWith('dev')) return false;
  try {
    const res = await fetch(`version.json?t=${Date.now()}`, { cache: 'no-store' });
    const { build } = (await res.json()) as { build: string };
    const url = new URL(location.href);
    if (build && build !== __BUILD__ && url.searchParams.get('v') !== build) {
      url.searchParams.set('v', build);
      location.replace(url.toString());
      return true;
    }
  } catch {
    /* offline or no version file: keep the current build */
  }
  return false;
}

const UI = {
  bg: {
    title: 'Цифри с думи',
    settings: 'Настройки',
    hint: 'Сложете курсора върху число или го маркирайте.',
    apply: 'Приложи',
    applyKey: (k: string | null) => (k ? `или ${k}` : ''),
    done: 'Добавено.',
    lang: 'Основен език',
    defaultKind: 'Формат за число без символ',
    defaultHint: 'Когато маркираното число няма $, €, лв., % или кв.м., се предлага този формат.',
    last: 'Последно използван',
    shortcuts: 'Клавишни комбинации',
    shortcutsHint: 'Щракнете в полето и натиснете новата комбинация (Ctrl или Alt + буква).',
    shortcutsUnsupported: 'Тази версия на Word не поддържа клавишни комбинации за добавки. Нужен е Microsoft 365 или Word 2408+.',
    applyAction: 'Приложи предложението',
    save: 'Запази',
    reset: 'По подразбиране',
    saved: 'Запазено.',
    inUse: (c: string) => `${c} вече се използва от Word или друга добавка.`,
    whichOne: 'Едно число ли е, или две? Изберете:',
    chooseAll: (t: string) => `Цялото: ${t}`,
    chooseNarrow: (t: string) => `Само: ${t}`,
    choiceLabel: 'Неясно число',
    choiceText: 'Предлагай избор („Цялото“ / „Само“)',
    choiceHint: 'Вкл.: при число като „13 125“ панелът предлага бутони за маркиране. Изкл.: чака да маркирате сами.',
    currency: 'Валута',
    currencyPrefix: 'Знак или код',
    currencyPosition: 'Място на знака или кода',
    currencyPositions: { before: 'Преди числото', after: 'След числото' },
    currencyPrefixes: { none: 'Нищо', sign: (s: string) => `Знак (${s})`, code: (c: string) => `Код (${c})` },
    currencyName: 'Име на валутата след скобите',
    units: 'Мерни единици',
    unitAbbr: 'Съкращение след числото (дка, м², кг)',
    unitWord: 'Пълна дума след скобите (декара)',
    unitsHint: 'Важи за метри, кв.м., куб.м., декари, хектари, килограми и тонове: 5 дка (пет) декара. При изключена дума тя остава в скобите.',
    date: 'Дата',
    dateAbbr: '„г.“ след датата',
    dateWord: '„година“ след скобите',
    bracketText: 'Текст в скобите',
    bracketStyles: { plain: 'Като документа', italic: 'Курсив' },
    resetAll: 'Възстанови по подразбиране',
    resetConfirm: 'Натиснете отново за потвърждение',
    resetDone: 'Настройките са върнати към началните.',
    percent: 'Процент',
    percentSign: 'Знак %',
    percentPosition: 'Място на знака',
    percentWord: 'Думата „процента“ след скобите',
    percentHint: 'Вкл.: 15% (петнадесет) процента. Изкл.: думата остава в скобите – 15% (петнадесет процента). Знак или дума, които вече са написани до числото, не се добавят втори път.',
    currencyHint: 'Важи за всички валути и езици. Ако знакът, кодът или името вече са написани до числото, не се добавят втори път.',
  },
  en: {
    title: 'Numbers to words',
    settings: 'Settings',
    hint: 'Put the cursor on a number or select it.',
    apply: 'Apply',
    applyKey: (k: string | null) => (k ? `or ${k}` : ''),
    done: 'Inserted.',
    lang: 'Main language',
    defaultKind: 'Format for a number without a symbol',
    defaultHint: 'Used when the selected number has no $, €, %, or unit next to it.',
    last: 'Last used',
    shortcuts: 'Keyboard shortcuts',
    shortcutsHint: 'Click a field and press the new combination (Ctrl or Alt + a letter).',
    shortcutsUnsupported: 'This version of Word does not support add-in shortcuts. Microsoft 365 or Word 2408+ is needed.',
    applyAction: 'Apply the suggestion',
    save: 'Save',
    reset: 'Defaults',
    saved: 'Saved.',
    inUse: (c: string) => `${c} is already used by Word or another add-in.`,
    whichOne: 'One number or two? Choose:',
    chooseAll: (t: string) => `All: ${t}`,
    chooseNarrow: (t: string) => `Only: ${t}`,
    choiceLabel: 'Unclear number',
    choiceText: 'Offer a choice ("All" / "Only")',
    choiceHint: 'On: for a number like "13 125" the panel offers buttons to select it. Off: waits for you to select.',
    currency: 'Currency',
    currencyPrefix: 'Sign or code',
    currencyPosition: 'Place of the sign or code',
    currencyPositions: { before: 'Before the number', after: 'After the number' },
    currencyPrefixes: { none: 'Nothing', sign: (s: string) => `Sign (${s})`, code: (c: string) => `Code (${c})` },
    currencyName: 'Currency name after the brackets',
    units: 'Measure units',
    unitAbbr: 'Short form after the number (daa, m², kg)',
    unitWord: 'Full word after the brackets (decares)',
    unitsHint: 'For metres, sq. m, cu. m, decares, hectares, kilograms and tonnes: 5 daa (five) decares. With the word switched off it stays inside the brackets.',
    date: 'Date',
    dateAbbr: '"г." after the date',
    dateWord: '"година" after the brackets',
    bracketText: 'Text in the brackets',
    bracketStyles: { plain: 'Same as the document', italic: 'Italic' },
    resetAll: 'Reset to default',
    resetConfirm: 'Press again to confirm',
    resetDone: 'The settings are back to their defaults.',
    percent: 'Percent',
    percentSign: '% sign',
    percentPosition: 'Place of the sign',
    percentWord: 'The word "percent" after the brackets',
    percentHint: 'On: 15% (fifteen) percent. Off: the word stays inside the brackets – 15% (fifteen percent). A sign or word already written next to the number is not added again.',
    currencyHint: 'Applies to all currencies and languages. A sign, code or name already written next to the number is not added again.',
  },
};

let currentText = '';
let currentAfter = '';
let currentAmbiguous = false;
let currentNarrow: string | undefined;
let currentKind: Kind | undefined;
let shortcutMap: Record<string, string | null> = defaultShortcuts();

const $ = (id: string) => document.getElementById(id)!;
const t = () => UI[state.lang];

function message(err: unknown): string {
  if (err instanceof ConversionError || err instanceof Error) return err.message;
  return String(err);
}

function setStatus(id: string, text: string, isError = false): void {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = text;
  el.className = isError ? 'status error' : 'status';
}

/** Settings → Currency and Percent, as the conversion needs them. */
function convertOptions(): ConvertOptions {
  return {
    currency: { prefix: state.currencyPrefix, position: state.currencyPosition, name: state.currencyName },
    percent: { sign: state.percentSign, position: state.percentPosition, word: state.percentWord },
    units: { abbr: state.unitAbbr, word: state.unitWord },
    date: { abbr: state.dateAbbr, word: state.dateWord },
    italic: state.italic,
  };
}

/** Runs a conversion from the ribbon, a shortcut or the pane, and remembers the format. */
async function run(kind: Kind | ((t: Target) => Kind)): Promise<void> {
  try {
    state.lastKind = await convertTarget(kind, state.lang, convertOptions());
    setStatus('status', t().done);
  } catch (err) {
    setStatus('status', message(err), true);
    throw err;
  }
}

async function applySuggestion(): Promise<void> {
  await run((target) => suggestion(target, state.preferredKind, state.lang));
}

/** Ribbon buttons and keyboard shortcuts call these by id (manifest.xml, shortcuts.json). */
function registerActions(): void {
  const wrap = (fn: () => Promise<void>) => async (event?: Office.AddinCommands.Event) => {
    try {
      await fn();
    } catch {
      /* the pane shows the error */
    } finally {
      event?.completed();
    }
  };
  for (const f of FORMATS) Office.actions.associate(f.action, wrap(() => run(f.kind)));
  Office.actions.associate(APPLY_ACTION, wrap(applySuggestion));
  Office.actions.associate(TOGGLE_LANG_ACTION, wrap(async () => {
    state.lang = state.lang === 'bg' ? 'en' : 'bg';
    await syncRibbon();
  }));
  for (const lang of ['bg', 'en'] as const) {
    Office.actions.associate(LANG_ACTIONS[lang], wrap(async () => {
      state.lang = lang;
      await syncRibbon();
    }));
  }
}

/**
 * Shows the current language on the ribbon: its button is greyed out, the other one is active.
 * Ribbon labels can't change at runtime, so enabling/disabling is the only signal Office allows.
 */
async function syncRibbon(): Promise<void> {
  if (!Office.context.requirements.isSetSupported('RibbonApi', '1.1')) return;
  const lang = state.lang;
  try {
    await Office.ribbon.requestUpdate({
      tabs: [{
        id: RIBBON.tab,
        groups: [{
          id: RIBBON.langGroup,
          controls: [
            { id: RIBBON.langControls.bg, enabled: lang !== 'bg' },
            { id: RIBBON.langControls.en, enabled: lang !== 'en' },
          ],
        }],
      }],
    });
  } catch {
    /* older Word: the ribbon just doesn't show the state */
  }
}

/* ---------- Main view ---------- */

function renderTiles(): void {
  $('formats').replaceChildren(
    ...FORMATS.map((f) => {
      const b = document.createElement('button');
      b.className = `tile ${f.tone}${f.kind === currentKind ? ' suggested' : ''}`;
      const key = shortcutMap[f.action];
      b.title = f.label[state.lang] + (key ? ` (${key})` : '');
      const glyph = document.createElement('span');
      glyph.className = 'glyph';
      glyph.textContent = f.glyph;
      const label = document.createElement('span');
      label.className = 'label';
      label.textContent = (f.short ?? f.label)[state.lang];
      b.append(glyph, label);
      b.addEventListener('click', () => { void run(f.kind).then(refresh, () => undefined); });
      return b;
    }),
  );
}

function renderSuggestion(): void {
  const out = $('preview');
  const apply = $('apply') as HTMLButtonElement;
  $('choices').hidden = true;
  $('kind-chip').textContent = currentKind ? formatOf(currentKind).label[state.lang] : '';
  if (!currentText.trim() || !currentKind) {
    $('selected').textContent = '';
    out.textContent = t().hint;
    out.className = 'preview empty';
    apply.disabled = true;
  } else if (currentAmbiguous) {
    $('selected').textContent = currentText.trim();
    const offer = state.offerChoice && !!currentNarrow;
    out.textContent = offer ? t().whichOne : AMBIGUOUS_MESSAGE[state.lang](currentText.trim());
    out.className = offer ? 'preview' : 'preview error';
    apply.disabled = true;
    if (offer) {
      $('choose-all').textContent = t().chooseAll(currentText.trim());
      $('choose-narrow').textContent = t().chooseNarrow(currentNarrow!);
    }
    $('choices').hidden = !offer;
  } else {
    $('selected').textContent = currentText.trim();
    try {
      out.textContent = preview(currentText, currentKind, state.lang, convertOptions());
      out.className = 'preview';
      apply.disabled = false;
    } catch (err) {
      out.textContent = message(err);
      out.className = 'preview error';
      apply.disabled = true;
    }
  }
  renderTiles();
}

async function refresh(): Promise<void> {
  try {
    const { text, after, ambiguous, narrow } = await readTarget();
    currentNarrow = narrow;
    currentText = text.length > 500 ? '' : text;
    currentAfter = after;
    currentAmbiguous = !!ambiguous;
  } catch {
    currentText = '';
    currentAfter = '';
    currentAmbiguous = false;
    currentNarrow = undefined;
  }
  currentKind = currentText.trim()
    ? suggestion({ text: currentText, after: currentAfter }, state.preferredKind, state.lang)
    : undefined;
  renderSuggestion();
}

/* ---------- Settings ---------- */

function renderSettings(): void {
  const s = t();
  $('lang-label').textContent = s.lang;
  $('default-label').textContent = s.defaultKind;
  $('choice-label').textContent = s.choiceLabel;
  $('choice-text').textContent = s.choiceText;
  $('choice-hint').textContent = s.choiceHint;
  ($('offer-choice') as HTMLInputElement).checked = state.offerChoice;
  $('default-hint').textContent = s.defaultHint;
  $('units-label').textContent = s.units;
  $('unit-abbr-text').textContent = s.unitAbbr;
  $('unit-word-text').textContent = s.unitWord;
  $('units-hint').textContent = s.unitsHint;
  ($('unit-abbr') as HTMLInputElement).checked = state.unitAbbr;
  ($('unit-word') as HTMLInputElement).checked = state.unitWord;
  $('date-label').textContent = s.date;
  $('date-abbr-text').textContent = s.dateAbbr;
  $('date-word-text').textContent = s.dateWord;
  ($('date-abbr') as HTMLInputElement).checked = state.dateAbbr;
  ($('date-word') as HTMLInputElement).checked = state.dateWord;
  $('bracket-label').textContent = s.bracketText;
  ($('bracket-style') as HTMLSelectElement).replaceChildren(
    new Option(s.bracketStyles.plain, 'plain', false, !state.italic),
    new Option(s.bracketStyles.italic, 'italic', false, state.italic),
  );
  if (!resetArmed) $('reset-all').textContent = s.resetAll;
  $('percent-label').textContent = s.percent;
  $('percent-sign-text').textContent = s.percentSign;
  $('percent-position-label').textContent = s.percentPosition;
  $('percent-word-text').textContent = s.percentWord;
  $('percent-hint').textContent = s.percentHint;
  ($('percent-sign') as HTMLInputElement).checked = state.percentSign;
  ($('percent-word') as HTMLInputElement).checked = state.percentWord;
  const percentPosition = $('percent-position') as HTMLSelectElement;
  percentPosition.replaceChildren(
    ...SIGN_POSITIONS.map((p) => new Option(s.currencyPositions[p], p, false, p === state.percentPosition)),
  );
  percentPosition.disabled = !state.percentSign;
  $('currency-label').textContent = s.currency;
  $('currency-prefix-label').textContent = s.currencyPrefix;
  $('currency-name-text').textContent = s.currencyName;
  $('currency-position-label').textContent = s.currencyPosition;
  const position = $('currency-position') as HTMLSelectElement;
  position.replaceChildren(
    ...CURRENCY_POSITIONS.map((p) => new Option(s.currencyPositions[p], p, false, p === state.currencyPosition)),
  );
  position.disabled = state.currencyPrefix === 'none';
  $('currency-hint').textContent = s.currencyHint;
  ($('currency-name') as HTMLInputElement).checked = state.currencyName;
  const signs = Object.values(CURRENCIES).flatMap((c) => c.sign ?? []).join(', ');
  const codes = Object.values(CURRENCIES).map((c) => c.code).join(', ');
  const prefixText: Record<CurrencyPrefix, string> = {
    none: s.currencyPrefixes.none, sign: s.currencyPrefixes.sign(signs), code: s.currencyPrefixes.code(codes),
  };
  ($('currency-prefix') as HTMLSelectElement).replaceChildren(
    ...CURRENCY_PREFIXES.map((p) => new Option(prefixText[p], p, false, p === state.currencyPrefix)),
  );
  $('shortcuts-label').textContent = s.shortcuts;
  $('shortcuts-save').textContent = s.save;
  $('shortcuts-reset').textContent = s.reset;
  document.querySelectorAll<HTMLButtonElement>('[data-lang]').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.lang === state.lang));
  });

  const select = $('default-kind') as HTMLSelectElement;
  select.replaceChildren(
    new Option(s.last, 'last', false, state.defaultKind === 'last'),
    ...FORMATS.map((f) => new Option(f.label[state.lang], f.kind, false, f.kind === state.defaultKind)),
  );

  const supported = shortcutsSupported();
  $('shortcuts-hint').textContent = supported ? s.shortcutsHint : s.shortcutsUnsupported;
  ($('shortcuts-save') as HTMLButtonElement).disabled = !supported;
  ($('shortcuts-reset') as HTMLButtonElement).disabled = !supported;
  const rows = [
    { action: APPLY_ACTION, name: s.applyAction },
    ...FORMATS.filter((f) => f.action in shortcutMap).map((f) => ({ action: f.action, name: f.label[state.lang] })),
  ];
  $('shortcuts').replaceChildren(
    ...rows.map(({ action, name }) => {
      const row = document.createElement('label');
      row.className = 'shortcut-row';
      const span = document.createElement('span');
      span.textContent = name;
      const input = document.createElement('input');
      input.readOnly = true;
      input.disabled = !supported;
      input.dataset.action = action;
      input.value = shortcutMap[action] ?? '—';
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Tab') return;
        e.preventDefault();
        if (e.key === 'Backspace' || e.key === 'Delete') { input.value = ''; return; }
        const combo = comboFromEvent(e);
        if (combo) input.value = combo;
      });
      row.append(span, input);
      return row;
    }),
  );
}

/** "Reset to default" asks once more before it clears the settings: confirm() is not available in a task pane. */
let resetArmed = false;
let resetTimer: number | undefined;

function onResetAll(): void {
  window.clearTimeout(resetTimer);
  if (!resetArmed) {
    resetArmed = true;
    $('reset-all').textContent = t().resetConfirm;
    setStatus('reset-status', '');
    resetTimer = window.setTimeout(() => {
      resetArmed = false;
      $('reset-all').textContent = t().resetAll;
    }, 5000);
    return;
  }
  resetArmed = false;
  state.reset();
  setStatus('reset-status', t().resetDone);
}

async function onSaveShortcuts(): Promise<void> {
  const inputs = [...document.querySelectorAll<HTMLInputElement>('#shortcuts input')];
  const map: Record<string, string> = {};
  for (const i of inputs) if (i.value && i.value !== '—') map[i.dataset.action!] = i.value;
  const changed = Object.entries(map).filter(([a, c]) => shortcutMap[a] !== c).map(([, c]) => c);
  const taken = await conflicts(changed);
  inputs.forEach((i) => i.classList.toggle('conflict', taken.includes(i.value)));
  if (taken.length) {
    setStatus('shortcuts-status', t().inUse(taken[0]), true);
    return;
  }
  try {
    await saveShortcuts(map);
    shortcutMap = await currentShortcuts();
    setStatus('shortcuts-status', t().saved);
    renderSettings();
    renderShortcutHint();
  } catch (err) {
    setStatus('shortcuts-status', message(err), true);
  }
}

async function onResetShortcuts(): Promise<void> {
  try {
    await saveShortcuts(defaultShortcuts());
    shortcutMap = await currentShortcuts();
    setStatus('shortcuts-status', t().saved);
    renderSettings();
    renderShortcutHint();
  } catch (err) {
    setStatus('shortcuts-status', message(err), true);
  }
}

/* ---------- Shell ---------- */

function renderShortcutHint(): void {
  $('shortcut').textContent = shortcutsSupported() ? t().applyKey(shortcutMap[APPLY_ACTION]) : '';
}

function renderAll(): void {
  $('title').textContent = t().title;
  $('settings-toggle').title = t().settings;
  $('apply').textContent = t().apply;
  renderShortcutHint();
  renderSettings();
  renderSuggestion();
  $('version').textContent = `v${__BUILD__}`;
}

function toggleSettings(): void {
  const open = $('settings-view').hidden;
  $('settings-view').hidden = !open;
  $('main-view').hidden = open;
  $('settings-toggle').setAttribute('aria-expanded', String(open));
}

async function initPane(): Promise<void> {
  if (!document.getElementById('app')) return;
  shortcutMap = await currentShortcuts();
  renderAll();
  $('settings-toggle').addEventListener('click', toggleSettings);
  $('apply').addEventListener('click', () => {
    if (currentKind) void run(currentKind).then(refresh, () => undefined);
  });
  // Enter applies while the main view has focus.
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !$('main-view').hidden && currentKind && !(e.target instanceof HTMLButtonElement)) {
      e.preventDefault();
      void run(currentKind).then(refresh, () => undefined);
    }
  });
  document.querySelectorAll<HTMLButtonElement>('[data-lang]').forEach((b) => {
    b.addEventListener('click', () => { state.lang = b.dataset.lang as Lang; });
  });
  ($('default-kind') as HTMLSelectElement).addEventListener('change', (e) => {
    state.defaultKind = (e.target as HTMLSelectElement).value as DefaultKind;
  });
  ($('offer-choice') as HTMLInputElement).addEventListener('change', (e) => {
    state.offerChoice = (e.target as HTMLInputElement).checked;
  });
  ($('currency-prefix') as HTMLSelectElement).addEventListener('change', (e) => {
    state.currencyPrefix = (e.target as HTMLSelectElement).value as CurrencyPrefix;
  });
  const onSwitch = (id: string, set: (on: boolean) => void) => {
    ($(id) as HTMLInputElement).addEventListener('change', (e) => set((e.target as HTMLInputElement).checked));
  };
  onSwitch('unit-abbr', (on) => { state.unitAbbr = on; });
  onSwitch('unit-word', (on) => { state.unitWord = on; });
  onSwitch('date-abbr', (on) => { state.dateAbbr = on; });
  onSwitch('date-word', (on) => { state.dateWord = on; });
  ($('bracket-style') as HTMLSelectElement).addEventListener('change', (e) => {
    state.italic = (e.target as HTMLSelectElement).value === 'italic';
  });
  $('reset-all').addEventListener('click', onResetAll);
  ($('percent-sign') as HTMLInputElement).addEventListener('change', (e) => {
    state.percentSign = (e.target as HTMLInputElement).checked;
  });
  ($('percent-position') as HTMLSelectElement).addEventListener('change', (e) => {
    state.percentPosition = (e.target as HTMLSelectElement).value as SignPosition;
  });
  ($('percent-word') as HTMLInputElement).addEventListener('change', (e) => {
    state.percentWord = (e.target as HTMLInputElement).checked;
  });
  ($('currency-position') as HTMLSelectElement).addEventListener('change', (e) => {
    state.currencyPosition = (e.target as HTMLSelectElement).value as CurrencyPosition;
  });
  ($('currency-name') as HTMLInputElement).addEventListener('change', (e) => {
    state.currencyName = (e.target as HTMLInputElement).checked;
  });
  $('choose-all').addEventListener('click', () => { void selectChoice('all').then(refresh); });
  $('choose-narrow').addEventListener('click', () => { void selectChoice('narrow').then(refresh); });
  $('shortcuts-save').addEventListener('click', () => { void onSaveShortcuts(); });
  $('shortcuts-reset').addEventListener('click', () => { void onResetShortcuts(); });
  state.onChange(() => {
    void syncRibbon();
    renderAll();
    void refresh();
  });
  Office.context.document.addHandlerAsync(Office.EventType.DocumentSelectionChanged, () => {
    void refresh();
  });
  void refresh();
}

Office.onReady(async () => {
  if (await reloadIfOutdated()) return;
  registerActions();
  void syncRibbon();
  // Load with the document, so the ribbon shows the saved language even before the pane is opened.
  try {
    void Office.addin.setStartupBehavior(Office.StartupBehavior.load);
  } catch {
    /* not supported here */
  }
  void initPane();
});
