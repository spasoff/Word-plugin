import type { CurrencyPosition, CurrencyPrefix, Kind, Lang, SignPosition } from '../core';

/**
 * Settings shared by the ribbon, the shortcuts and the task pane.
 * localStorage is per add-in origin, so all of them see the same values.
 */
const KEY = 'numwords.v1';

/** 'last' = suggest the format used last time for a bare number. */
export type DefaultKind = 'last' | Kind;

interface State {
  lastKind?: Kind; lang: Lang; defaultKind: DefaultKind; offerChoice: boolean;
  currencyPrefix: CurrencyPrefix; currencyPosition: CurrencyPosition; currencyName: boolean;
  percentSign: boolean; percentPosition: SignPosition; percentWord: boolean;
}

const DEFAULTS: State = {
  lang: 'bg', defaultKind: 'last', offerChoice: true, currencyPrefix: 'none', currencyPosition: 'before', currencyName: true,
  percentSign: true, percentPosition: 'after', percentWord: true,
};

function read(): State {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
  } catch {
    return { ...DEFAULTS };
  }
}

function write(patch: Partial<State>): void {
  localStorage.setItem(KEY, JSON.stringify({ ...read(), ...patch }));
  listeners.forEach((l) => l());
}

const listeners = new Set<() => void>();

export const state = {
  get lastKind(): Kind | undefined { return read().lastKind; },
  set lastKind(kind: Kind | undefined) { write({ lastKind: kind }); },
  get lang(): Lang { return read().lang; },
  set lang(lang: Lang) { write({ lang }); },
  /** Offer "whole / only this" buttons when the number under the cursor is unclear. */
  get offerChoice(): boolean { return read().offerChoice; },
  set offerChoice(on: boolean) { write({ offerChoice: on }); },
  /** Written before the number for a currency format: nothing, "€" or "EUR". */
  get currencyPrefix(): CurrencyPrefix { return read().currencyPrefix; },
  set currencyPrefix(prefix: CurrencyPrefix) { write({ currencyPrefix: prefix }); },
  /** The sign or code goes before or after the number: "€100" / "100 €". */
  get currencyPosition(): CurrencyPosition { return read().currencyPosition; },
  set currencyPosition(position: CurrencyPosition) { write({ currencyPosition: position }); },
  /** Write the currency name after the brackets: "… (…) евро". */
  get currencyName(): boolean { return read().currencyName; },
  set currencyName(on: boolean) { write({ currencyName: on }); },
  /** Write "%" next to the number: "15% (…)". */
  get percentSign(): boolean { return read().percentSign; },
  set percentSign(on: boolean) { write({ percentSign: on }); },
  /** The "%" goes before or after the number: "%15" / "15%". */
  get percentPosition(): SignPosition { return read().percentPosition; },
  set percentPosition(position: SignPosition) { write({ percentPosition: position }); },
  /** Write the word after the brackets instead of inside them: "15% (петнадесет) процента". */
  get percentWord(): boolean { return read().percentWord; },
  set percentWord(on: boolean) { write({ percentWord: on }); },
  get defaultKind(): DefaultKind { return read().defaultKind; },
  set defaultKind(kind: DefaultKind) { write({ defaultKind: kind }); },
  /** The format to fall back on for a bare number. */
  get preferredKind(): Kind | undefined {
    const s = read();
    return s.defaultKind === 'last' ? s.lastKind : s.defaultKind;
  },
  onChange(listener: () => void): void { listeners.add(listener); },
};

// Another runtime (ribbon without shared runtime) changed the settings.
window.addEventListener('storage', (e) => {
  if (e.key === KEY) listeners.forEach((l) => l());
});
