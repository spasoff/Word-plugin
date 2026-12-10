/* global Office */
import { defaultShortcuts } from './formats';

/** Custom shortcuts need KeyboardShortcuts 1.1 (Microsoft 365 / retail Word 2408+, Mac 16.88+, web). */
export function shortcutsSupported(): boolean {
  return typeof Office !== 'undefined'
    && !!Office.context?.requirements?.isSetSupported('KeyboardShortcuts', '1.1')
    && !!Office.actions?.replaceShortcuts;
}

export async function currentShortcuts(): Promise<Record<string, string | null>> {
  const defaults = defaultShortcuts();
  if (!shortcutsSupported()) return defaults;
  try {
    return { ...defaults, ...(await Office.actions.getShortcuts()) };
  } catch {
    return defaults;
  }
}

/**
 * Turns a keydown into Office's shortcut syntax ("Ctrl+Alt+Shift+E"), or null while only
 * modifiers are held. Office needs Ctrl or Alt plus exactly one letter or digit.
 */
export function comboFromEvent(e: KeyboardEvent): string | null {
  const key = e.code.startsWith('Key') ? e.code.slice(3) : e.code.startsWith('Digit') ? e.code.slice(5) : null;
  if (!key) return null;
  const mods = [e.ctrlKey || e.metaKey ? 'Ctrl' : '', e.altKey ? 'Alt' : '', e.shiftKey ? 'Shift' : ''].filter(Boolean);
  if (!mods.includes('Ctrl') && !mods.includes('Alt')) return null;
  return [...mods, key].join('+');
}

export async function conflicts(combos: string[]): Promise<string[]> {
  if (!shortcutsSupported() || !combos.length) return [];
  try {
    const result = await Office.actions.areShortcutsInUse(combos);
    return result.filter((r) => r.inUse).map((r) => r.shortcut);
  } catch {
    return [];
  }
}

export async function saveShortcuts(map: Record<string, string>): Promise<void> {
  await Office.actions.replaceShortcuts(map);
}
