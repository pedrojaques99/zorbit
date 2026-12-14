/** Mouse controls a binding can target. Physical parts plus the holds and gestures built on them.
 *  `dpi` is listed so the drawing can name it, but it never reaches Windows: the mouse handles it. */
export const CONTROLS = [
  'left', 'right', 'middle', 'wheel-up', 'wheel-down', 'back', 'forward', 'tilt-left', 'tilt-right', 'dpi',
  'hold-middle', 'gesture-up', 'gesture-down', 'gesture-left', 'gesture-right',
] as const;
export type Control = (typeof CONTROLS)[number];

export const MODS = ['ctrl', 'shift', 'alt', 'win'] as const;
export type Mod = (typeof MODS)[number];

export const KINDS = ['keys', 'sharex', 'open', 'command', 'text', 'orbit'] as const;
export type Kind = (typeof KINDS)[number];

/** One thing the mouse can do. `value` depends on `kind`: AHK keys, a ShareX capture, a path… */
export interface Action {
  id: string;
  name: string;
  kind: Kind;
  value: string;
  group?: string;
  icon?: string;
  note?: string;
}

export interface Binding { control: Control; mods?: Mod[]; action: string }

/** A profile: what the mouse does while one of `exes` is the active window. `global` has no exes. */
export interface AppProfile {
  id: string;
  name: string;
  exes: string[];
  /** Up to 6 action ids, clockwise from the top, for the orbit. Empty = inherit the global one. */
  orbit: string[];
  bindings: Binding[];
}

export interface Settings {
  enabled: boolean;
  holdMs: number;
  slopPx: number;
  gesturePx: number;
  sharex: string;
  ahk: string;
}

export interface MouseMap {
  version: 1;
  settings: Settings;
  /** Global keyboard shortcuts, AHK syntax (`#+s` = Win+Shift+S). */
  keyboard: { key: string; action: string }[];
  library: Action[];
  apps: AppProfile[];
}
