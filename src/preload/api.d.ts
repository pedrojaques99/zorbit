import type { Calibration, DetectedMouse, InputEvent, PartId } from '../shared/types';

export interface OrbitApi {
  detect(): Promise<DetectedMouse[]>;
  calibrations(): Promise<Record<string, Calibration>>;
  listen(on: boolean): Promise<void>;
  saveCalibration(id: string, parts: PartId[]): Promise<Record<string, Calibration>>;
  onInput(cb: (e: InputEvent) => void): () => void;
}

declare global { interface Window { orbit: OrbitApi } }
