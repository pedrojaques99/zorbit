export type { DetectedMouse } from '../../packages/core/src/detect/types';

/** Every control a mouse can have. Calibration and the drawing speak this vocabulary. */
export type PartId =
  | 'left' | 'right' | 'middle' | 'wheel-up' | 'wheel-down'
  | 'back' | 'forward' | 'tilt-left' | 'tilt-right' | 'dpi';

/** What the user actually pressed during calibration, per device id ("2717:5070"). */
export interface Calibration {
  parts: PartId[];
  at: string;
}

export type InputEvent = { part: PartId; at: number };
