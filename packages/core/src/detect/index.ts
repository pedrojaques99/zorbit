import { listRawPointers } from './windows.js';
import type { DetectedMouse, RawPointer } from './types.js';
import { KNOWN_MODELS, VENDORS } from './known.js';

export type { DetectedMouse, RawPointer } from './types.js';
export { parseIds } from './windows.js';

const hex = (n: number) => n.toString(16).padStart(4, '0');
const SAYS_MOUSE = /\b(mouse|mice|trackball|trackpad|touchpad)\b/i;
const SAYS_KEYBOARD = /\b(keyboard|teclado|keypad|blackwidow|macro|composite)\b/i;

/**
 * Collapses the collections of one physical device (same VID:PID) and ranks devices by how
 * likely each is to be the mouse in the user's hand. Pure: takes what the OS reported.
 */
export function rankPointers(raw: RawPointer[]): DetectedMouse[] {
  const groups = new Map<string, RawPointer[]>();
  for (const r of raw) {
    const k = `${hex(r.vid)}:${hex(r.pid)}`;
    groups.set(k, [...(groups.get(k) ?? []), r]);
  }
  const out: DetectedMouse[] = [];
  for (const [id, rs] of groups) {
    const best = rs.find((r) => r.product) ?? rs[0];
    const known = KNOWN_MODELS[id];
    const vendor = known?.vendor ?? VENDORS[best.vid] ?? (best.manufacturer || `Vendor ${hex(best.vid)}`);
    // "Razer BlackWidow 2013" from vendor Razer reads "Razer Razer BlackWidow" if not trimmed.
    const raw = known?.model ?? (best.product || `Mouse ${id}`);
    const model = raw.toLowerCase().startsWith(vendor.toLowerCase() + ' ') ? raw.slice(vendor.length + 1) : raw;
    const declared = Math.max(...rs.map((r) => r.declaredButtons ?? 0)) || null;
    const sharesKeyboard = rs.some((r) => r.sharesKeyboard);
    const name = `${best.product} ${model}`;

    const why: string[] = [];
    let score = 0.5;
    if (known) { score += 0.4; why.push('known model'); }
    if (SAYS_MOUSE.test(name)) { score += 0.3; why.push('name says mouse'); }
    if (SAYS_KEYBOARD.test(name)) { score -= 0.4; why.push('name says keyboard'); }
    if (sharesKeyboard && !SAYS_MOUSE.test(name) && !known) { score -= 0.3; why.push('same device is also a keyboard'); }
    if ((declared ?? 0) >= 3) score += 0.1;
    if (rs.some((r) => r.hasHorizontalWheel)) { score += 0.05; why.push('horizontal wheel'); }

    out.push({
      id, vid: best.vid, pid: best.pid, vendor, model,
      connection: rs.some((r) => r.bluetooth) ? 'bluetooth' : 'usb',
      declaredButtons: declared,
      // Declared counts are padded by cheap firmwares (5 is the usual lie); only a known model
      // or the calibration step can say less. Never guess below the 3 every mouse has.
      likelyButtons: known?.buttons ?? Math.max(3, declared ?? 3),
      hasHorizontalWheel: known?.horizontalWheel ?? rs.some((r) => r.hasHorizontalWheel),
      confidence: Math.max(0, Math.min(1, score)),
      why, sharesKeyboard, collections: rs.length,
    });
  }
  return out.sort((a, b) => b.confidence - a.confidence);
}

/** The mice on this machine, most likely first. Empty off Windows (for now). */
export function detectMice(): DetectedMouse[] {
  return rankPointers(listRawPointers());
}
