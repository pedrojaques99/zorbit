// Where the cursor points on the orbit, and when the orbit should give up. Pure, so it is tested;
// the window code only measures the cursor and acts on the answer.
// Geometry matches @visant/orbit-menu: actions on an arc of `spread` degrees centred straight up.

export interface OrbitGeometry { radius: number; spread: number }
export const DEFAULT_GEOMETRY: OrbitGeometry = { radius: 100, spread: 160 };

/** Index of the aimed action, or null (too close to the centre, or between actions). */
export function aimedIndex(dx: number, dy: number, n: number, g: OrbitGeometry = DEFAULT_GEOMETRY): number | null {
  if (!n || Math.hypot(dx, dy) < g.radius * 0.45) return null;
  const angles = n === 1 ? [-90] : Array.from({ length: n }, (_, i) => -90 - g.spread / 2 + (g.spread * i) / (n - 1));
  const a = (Math.atan2(dy, dx) * 180) / Math.PI;
  let best = 0, min = Infinity;
  angles.forEach((t, i) => { const d = Math.abs(((a - t + 540) % 360) - 180); if (d < min) { min = d; best = i; } });
  return min <= 50 ? best : null;
}

/** The cursor left the arc for good: past 2.2× the radius there is no action left to reach. */
export const leftOrbit = (dx: number, dy: number, g: OrbitGeometry = DEFAULT_GEOMETRY) => Math.hypot(dx, dy) > g.radius * 2.2;

/** Wheel released: fire what is aimed, or close. Never stay open waiting for a second gesture. */
export function onRelease(dx: number, dy: number, n: number, g: OrbitGeometry = DEFAULT_GEOMETRY): { fire: number } | { close: true } {
  const i = aimedIndex(dx, dy, n, g);
  return i === null ? { close: true } : { fire: i };
}
