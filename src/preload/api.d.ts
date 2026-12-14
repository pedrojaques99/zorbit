import type { MouseMap, RawEvent } from '../../packages/core/src/index';
import type { EngineStatus } from '../main/engine';
import type { Calibration, DetectedMouse, OrbitOpen } from '../shared/types';

export interface OrbitApi {
  detect(): Promise<DetectedMouse[]>;
  calibrations(): Promise<Record<string, Calibration>>;
  saveCalibration(id: string, patch: Omit<Calibration, 'at'>): Promise<Record<string, Calibration>>;
  getMap(): Promise<{ map: MouseMap; status: EngineStatus }>;
  saveMap(m: MouseMap): Promise<{ errors: string[]; status: EngineStatus }>;
  testAction(id: string): Promise<void>;
  /** 7Panel Studio's keyboard_config.json buttons, or null when 7Panel is not installed. */
  padButtons(): Promise<Record<string, { type?: string; label?: string; emoji?: string | null; path?: string | null }> | null>;
  onInput(cb: (e: RawEvent) => void): () => void;
}

export interface OrbitOverlayApi {
  onOpen(cb: (p: OrbitOpen) => void): () => void;
  onAim(cb: (i: number | null) => void): () => void;
  onResult(cb: (r: { ok: boolean; text: string }) => void): () => void;
  run(id: string): Promise<void>;
  close(): void;
}

declare global { interface Window { orbit: OrbitApi; orbitOverlay: OrbitOverlayApi } }
