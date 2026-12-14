export { detectMice, rankPointers, parseIds } from './detect/index.js';
export type { DetectedMouse, RawPointer } from './detect/index.js';
export { KNOWN_MODELS, VENDORS } from './detect/known.js';
export * from './engine/types.js';
export { SHAREX_CAPTURES, DEFAULT_SHAREX, ORBIT_OPEN, ORBIT_RELEASE, ORBIT_TARGET_FILE, body, hotkey, oneShot, generateScript, str } from './engine/ahk.js';
export { DEFAULT_LIBRARY, defaultMap } from './engine/defaults.js';
export { validateMap } from './engine/validate.js';
export { WM_INPUT, registerSink, readInput, type RawEvent } from './input/rawinput.js';
export { aimedIndex, leftOrbit, onRelease, DEFAULT_GEOMETRY } from './orbit/aim.js';
