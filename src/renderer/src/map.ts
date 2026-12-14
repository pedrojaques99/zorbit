import type { Action, Control, Mod, MouseMap } from '@orbit-mouse/core';

export const sameMods = (a: Mod[] = [], b: Mod[] = []) => a.length === b.length && a.every((m) => b.includes(m));

/** What a control does in a profile: its own binding, else the All apps one. */
export function bindingOf(map: MouseMap, appId: string, control: Control, mods: Mod[]): { action: Action | null; inherited: boolean } {
  const lib = new Map(map.library.map((a) => [a.id, a]));
  const find = (id: string) => map.apps.find((a) => a.id === id)?.bindings.find((b) => b.control === control && sameMods(b.mods, mods));
  const own = find(appId);
  if (own) return { action: lib.get(own.action) ?? null, inherited: false };
  const g = appId === 'global' ? undefined : find('global');
  return { action: g ? lib.get(g.action) ?? null : null, inherited: !!g };
}

export function setBinding(map: MouseMap, appId: string, control: Control, mods: Mod[], action: string | null): MouseMap {
  return {
    ...map,
    apps: map.apps.map((a) => {
      if (a.id !== appId) return a;
      const rest = a.bindings.filter((b) => !(b.control === control && sameMods(b.mods, mods)));
      return { ...a, bindings: action ? [...rest, { control, mods: mods.length ? mods : undefined, action }] : rest };
    }),
  };
}

export function setOrbit(map: MouseMap, appId: string, orbit: string[]): MouseMap {
  return { ...map, apps: map.apps.map((a) => (a.id === appId ? { ...a, orbit } : a)) };
}

/** Left and right click without a modifier are never rebound: the mouse must keep clicking. */
export const locked = (c: Control, mods: Mod[]) => (c === 'left' || c === 'right') && !mods.length;
export const noMods = (c: Control) => c === 'hold-middle' || c.startsWith('gesture-');

export const MOD_LABEL: Record<Mod, string> = { ctrl: 'Ctrl', shift: 'Shift', alt: 'Alt', win: 'Win' };
