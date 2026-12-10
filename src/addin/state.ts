import type { Kind, Lang } from '../core';

/**
 * Settings shared by the ribbon, the shortcuts and the task pane.
 * localStorage is per add-in origin, so all of them see the same values.
 */
const KEY = 'numwords.v1';

/** 'last' = suggest the format used last time for a bare number. */
export type DefaultKind = 'last' | Kind;

interface State { lastKind?: Kind; lang: Lang; defaultKind: DefaultKind; offerChoice: boolean }

function read(): State {
  try {
    return { lang: 'bg', defaultKind: 'last', offerChoice: true, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
  } catch {
    return { lang: 'bg', defaultKind: 'last', offerChoice: true };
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
