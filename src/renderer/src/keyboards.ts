// Keyboard drawings. Keys are matched by what Raw Input reports (virtual key, E0 flag, scan code),
// so the drawing lights up for the physical key whatever the language layout says.
// Programmable keys (macro pads, Razer M1–M5) have no fixed code: they are `learn` slots that
// take the signature of whatever the key sends during learning.
import type { RawEvent } from '@orbit-mouse/core';

export interface KeySpec {
  id: string; label: string;
  x: number; y: number; w?: number; h?: number; // in key units
  vk?: number; e0?: boolean; scan?: number;
  learn?: boolean;
}
export interface KeyboardLayout { id: string; name: string; keys: KeySpec[]; width: number; height: number }

type Row = (string | [label: string, vk: number, w?: number, extra?: Partial<KeySpec>] | number)[];

/** Lays out rows left to right: a number is a gap, a tuple a key. */
function rows(x0: number, y0: number, spec: Row[], idp: string): KeySpec[] {
  const out: KeySpec[] = [];
  spec.forEach((row, r) => {
    let x = x0;
    for (const k of row) {
      if (typeof k === 'number') { x += k; continue; }
      if (typeof k === 'string') continue;
      const [label, vk, w = 1, extra = {}] = k;
      out.push({ id: `${idp}${r}-${label}-${vk}${extra.e0 ? 'e' : ''}`, label, x, y: y0 + r + (r > 0 ? 0.25 : 0), w, vk, ...extra });
      x += w;
    }
  });
  return out;
}

const L = (c: string) => [c, c.charCodeAt(0)] as [string, number];
const FKEYS: Row = [['Esc', 0x1b], 1, ['F1', 0x70], ['F2', 0x71], ['F3', 0x72], ['F4', 0x73], 0.5, ['F5', 0x74], ['F6', 0x75], ['F7', 0x76], ['F8', 0x77], 0.5, ['F9', 0x78], ['F10', 0x79], ['F11', 0x7a], ['F12', 0x7b]];
const MAIN: Row[] = [
  FKEYS,
  [['`', 0xc0], ...'1234567890'.split('').map(L), ['-', 0xbd], ['=', 0xbb], ['Backspace', 0x08, 2]],
  [['Tab', 0x09, 1.5], ...'QWERTYUIOP'.split('').map(L), ['[', 0xdb], [']', 0xdd], ['\\', 0xdc, 1.5]],
  [['Caps', 0x14, 1.75], ...'ASDFGHJKL'.split('').map(L), [';', 0xba], ["'", 0xde], ['Enter', 0x0d, 2.25, { e0: false }]],
  [['Shift', 0x10, 2.25, { scan: 0x2a }], ...'ZXCVBNM'.split('').map(L), [',', 0xbc], ['.', 0xbe], ['/', 0xbf], ['Shift', 0x10, 2.75, { scan: 0x36 }]],
  [['Ctrl', 0x11, 1.25, { e0: false }], ['Win', 0x5b, 1.25], ['Alt', 0x12, 1.25, { e0: false }], ['Space', 0x20, 6.25], ['Alt', 0x12, 1.25, { e0: true }], ['Win', 0x5c, 1.25], ['Menu', 0x5d, 1.25], ['Ctrl', 0x11, 1.25, { e0: true }]],
];
const NAV: Row[] = [
  [['PrtSc', 0x2c], ['ScrLk', 0x91], ['Pause', 0x13]],
  [['Ins', 0x2d], ['Home', 0x24], ['PgUp', 0x21]],
  [['Del', 0x2e], ['End', 0x23], ['PgDn', 0x22]],
  [],
  [1, ['↑', 0x26]],
  [['←', 0x25], ['↓', 0x28], ['→', 0x27]],
];
const PAD: Row[] = [
  [],
  [['Num', 0x90], ['/', 0x6f], ['*', 0x6a], ['-', 0x6d]],
  [['7', 0x67], ['8', 0x68], ['9', 0x69], ['+', 0x6b, 1, { h: 2.25 }]],
  [['4', 0x64], ['5', 0x65], ['6', 0x66]],
  [['1', 0x61], ['2', 0x62], ['3', 0x63], ['Enter', 0x0d, 1, { e0: true, h: 2.25 }]],
  [['0', 0x60, 2], ['.', 0x6e]],
];

function fullSize(x0: number, idp = ''): KeySpec[] {
  return [...rows(x0, 0, MAIN, idp + 'm'), ...rows(x0 + 15.25, 0, NAV, idp + 'n'), ...rows(x0 + 18.5, 0, PAD, idp + 'p')];
}

export const LAYOUTS: Record<string, KeyboardLayout> = {
  // Razer BlackWidow (2013): full size plus the M1–M5 macro column on the left.
  'razer-m5': {
    id: 'razer-m5', name: 'Full size + M1–M5',
    keys: [
      ...['M1', 'M2', 'M3', 'M4', 'M5'].map((m, i): KeySpec => ({ id: m, label: m, x: 0, y: i + 1.25, learn: true })),
      ...fullSize(1.5),
    ],
    width: 24, height: 6.25,
  },
  // 12-key macro pad: every key is programmable, so every key is learned.
  'macro-12': {
    id: 'macro-12', name: '12-key macro pad',
    keys: Array.from({ length: 12 }, (_, i): KeySpec => ({ id: `K${i + 1}`, label: `${i + 1}`, x: (i % 4) * 1.15, y: Math.floor(i / 4) * 1.15, learn: true })),
    width: 4.45, height: 3.3,
  },
  full: { id: 'full', name: 'Full size', keys: fullSize(0), width: 22.5, height: 6.25 },
};

/** Which drawing a keyboard gets, by VID:PID. Unknown keyboards get the plain full size. */
export const KEYBOARD_MODELS: Record<string, string> = {
  '1532:011b': 'razer-m5',
  '1189:8840': 'macro-12',
};
/** Friendlier names than the USB product string for devices we know ("USB Composite Device"). */
export const KEYBOARD_NAMES: Record<string, string> = { '1189:8840': 'Macro pad' };
export const layoutFor = (id: string) => LAYOUTS[KEYBOARD_MODELS[id] ?? 'full'];

const MOD_VK = new Set([0x10, 0x11, 0x12, 0x5b, 0x5c, 0xa0, 0xa1, 0xa2, 0xa3, 0xa4, 0xa5]);
export const isModifier = (vk: number) => MOD_VK.has(vk);

/** Stable signature of a key event, for learned slots. Null for releases and idle HID reports. */
export function signature(e: RawEvent, mods: ReadonlySet<string>): string | null {
  if (e.kind === 'key') return e.down && !isModifier(e.vkey) ? `k:${[...mods].sort().join('+')}:${e.vkey}:${e.e0 ? 1 : 0}` : null;
  if (e.kind === 'hid') return /^0*$/.test(e.report.slice(2)) ? null : `h:${e.report}`;
  return null;
}

const VK_NAME: Record<number, string> = { 0x0d: 'Enter', 0x20: 'Space', 0x1b: 'Esc', 0x09: 'Tab', 0x08: 'Backspace' };
/** Human name of a learned signature: "Ctrl+F13", "HID report". */
export function signatureName(sig: string): string {
  if (sig.startsWith('h:')) return 'Vendor signal';
  const [, mods, vk] = sig.split(':');
  const n = Number(vk);
  const key = n >= 0x70 && n <= 0x87 ? `F${n - 0x6f}` : VK_NAME[n] ?? (n >= 0x30 && n <= 0x5a ? String.fromCharCode(n) : `key ${n}`);
  return [...(mods ? mods.split('+') : []), key].join('+');
}

export function matches(k: KeySpec, e: Extract<RawEvent, { kind: 'key' }>): boolean {
  if (k.learn || k.vk === undefined) return false;
  if (k.vk !== e.vkey) return false;
  if (k.e0 !== undefined && k.e0 !== e.e0) return false;
  if (k.scan !== undefined && k.scan !== e.scan) return false;
  return true;
}
