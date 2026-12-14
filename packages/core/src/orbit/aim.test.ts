import { describe, expect, test } from 'vitest';
import { aimedIndex, leftOrbit, onRelease } from './aim.js';

// Screen axes: y grows downwards, so "up" is dy < 0. Six actions span -170°…-10°.
const at = (deg: number, r = 100) => [Math.cos((deg * Math.PI) / 180) * r, Math.sin((deg * Math.PI) / 180) * r] as const;

describe('orbit aim', () => {
  test('pointing at each action picks it', () => {
    const angles = [-170, -138, -106, -74, -42, -10];
    angles.forEach((a, i) => expect(aimedIndex(...at(a), 6)).toBe(i));
  });
  test('near the centre aims at nothing', () => expect(aimedIndex(...at(-90, 30), 6)).toBeNull());
  test('straight down, far from every action, aims at nothing', () => expect(aimedIndex(...at(90), 6)).toBeNull());
  test('a single action sits on top', () => expect(aimedIndex(...at(-90), 1)).toBe(0));
});

describe('orbit gives up', () => {
  test('release without aim closes', () => expect(onRelease(...at(-90, 20), 6)).toEqual({ close: true }));
  test('release on an action fires it', () => expect(onRelease(...at(-10), 6)).toEqual({ fire: 5 }));
  test('moving well past the arc closes, aiming at the arc does not', () => {
    expect(leftOrbit(...at(-90, 120))).toBe(false);
    expect(leftOrbit(...at(-90, 240))).toBe(true);
  });
});
