export type { DetectedMouse } from '../../packages/core/src/detect/types';

/** Every control a mouse can have. Calibration and the drawing speak this vocabulary. */
export type PartId =
  | 'left' | 'right' | 'middle' | 'wheel-up' | 'wheel-down'
  | 'back' | 'forward' | 'tilt-left' | 'tilt-right' | 'dpi';

/** What the user actually pressed during calibration, per device id ("2717:5070"). */
export interface Calibration {
  /** Mouse: the parts the user pressed. */
  parts?: PartId[];
  /** Keyboard: learned slot id (M1, K3…) → signature of what that key sends. */
  keys?: Record<string, string>;
  at: string;
}

/** What the orbit overlay shows when it opens. */
export interface OrbitOpen {
  profile: string;
  actions: { id: string; name: string; icon?: string }[];
}
