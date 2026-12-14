import type { Calibration, DetectedMouse, PartId } from '../../shared/types';

export const PART_NAME: Record<PartId, string> = {
  left: 'Left button', right: 'Right button', middle: 'Wheel click',
  'wheel-up': 'Scroll up', 'wheel-down': 'Scroll down',
  back: 'Side · back', forward: 'Side · forward',
  'tilt-left': 'Tilt left', 'tilt-right': 'Tilt right', dpi: 'DPI button',
};

export const DEFAULT_ACTION: Record<PartId, string> = {
  left: 'Click', right: 'Context menu', middle: 'Middle click',
  'wheel-up': 'Scroll', 'wheel-down': 'Scroll',
  back: 'Back', forward: 'Forward',
  'tilt-left': 'Scroll sideways', 'tilt-right': 'Scroll sideways', dpi: 'Handled by the mouse',
};

/** Buttons that count as "buttons" (the wheel notches and tilt are axes). */
export const BUTTON_PARTS: PartId[] = ['left', 'right', 'middle', 'back', 'forward', 'dpi'];
const ORDER: PartId[] = ['left', 'right', 'middle', 'wheel-up', 'wheel-down', 'forward', 'back', 'dpi', 'tilt-left', 'tilt-right'];

function fromCount(n: number, hwheel: boolean): PartId[] {
  const p: PartId[] = ['left', 'right', 'middle', 'wheel-up', 'wheel-down'];
  if (n >= 4) p.push('back');
  if (n >= 5) p.push('forward');
  if (n >= 6) p.push('dpi');
  if (hwheel) p.push('tilt-left', 'tilt-right');
  return p;
}

export const sortParts = (ps: Iterable<PartId>) => ORDER.filter((p) => new Set(ps).has(p));

/** What the drawing shows. Calibrated beats guessed; while calibrating, show the declared ceiling. */
export function partsFor(m: DetectedMouse, cal: Calibration | undefined, calibrating: boolean, seen: ReadonlySet<PartId>): PartId[] {
  if (calibrating) {
    const ceiling = fromCount(Math.max(m.declaredButtons ?? 0, m.likelyButtons), m.hasHorizontalWheel);
    return sortParts([...ceiling, ...seen]);
  }
  if (cal?.parts) return sortParts([...cal.parts, 'wheel-up', 'wheel-down']);
  return fromCount(m.likelyButtons, m.hasHorizontalWheel);
}

export const buttonCount = (parts: Iterable<PartId>) => [...parts].filter((p) => BUTTON_PARTS.includes(p)).length;

export const EXTRA_NAME = { 'hold-middle': 'Hold wheel', 'gesture-up': 'Gesture ↑', 'gesture-down': 'Gesture ↓', 'gesture-left': 'Gesture ←', 'gesture-right': 'Gesture →' } as const;
