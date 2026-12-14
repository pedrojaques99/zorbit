import { describe, expect, test } from 'vitest';
import { parseIds, rankPointers, type RawPointer } from './index.js';

const p = (o: Partial<RawPointer>): RawPointer => ({
  path: '', vid: 0, pid: 0, bluetooth: false, product: '', manufacturer: '',
  declaredButtons: 3, hasHorizontalWheel: false, sharesKeyboard: false, ...o,
});

describe('parseIds', () => {
  test('USB collection path', () => {
    expect(parseIds('\\\\?\\HID#VID_2717&PID_5070&MI_00&Col01#8&4b41e0b&0&0000#{378de44c}')).toEqual({ vid: 0x2717, pid: 0x5070 });
  });
  test('Bluetooth path carries a 8-digit vendor', () => {
    expect(parseIds('\\\\?\\HID#{00001124-0000-1000-8000-00805f9b34fb}_VID&0002046d_PID&b023&Col01#9&abc')).toEqual({ vid: 0x046d, pid: 0xb023 });
  });
});

describe('rankPointers', () => {
  // The three collections measured on the author's desk, minus the known-model entry for the mouse.
  const desk = [
    p({ vid: 0x1532, pid: 0x011b, product: 'Razer BlackWidow 2013', sharesKeyboard: true }),
    p({ vid: 0x1189, pid: 0x8840, product: 'USB Composite Device', sharesKeyboard: true }),
    p({ vid: 0x9999, pid: 0x0001, product: 'Generic Wireless Mouse', declaredButtons: 5, sharesKeyboard: true }),
  ];

  test('a mouse that is not in the known list still ranks first', () => {
    const r = rankPointers(desk);
    expect(r[0].model).toBe('Generic Wireless Mouse');
    expect(r[0].confidence).toBeGreaterThan(0.8);
    expect(r.slice(1).every((m) => m.confidence < 0.3)).toBe(true);
  });

  test('known model names the device and gives its physical count', () => {
    const [m] = rankPointers([p({ vid: 0x2717, pid: 0x5070, product: 'Xiaomi Wireless Mouse 3 Colorful', declaredButtons: 5 })]);
    expect(m).toMatchObject({ vendor: 'Xiaomi', model: 'Wireless Mouse 3 Colorful', declaredButtons: 5, likelyButtons: 5 });
  });

  test('collections of one device collapse, vendor is not repeated in the model', () => {
    const r = rankPointers([p({ vid: 0x1532, pid: 0x011b, product: 'Razer BlackWidow 2013' }), p({ vid: 0x1532, pid: 0x011b })]);
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ vendor: 'Razer', model: 'BlackWidow 2013', collections: 2 });
  });

  test('never guesses fewer than 3 buttons', () => {
    expect(rankPointers([p({ vid: 1, pid: 1, product: 'X mouse', declaredButtons: 2 })])[0].likelyButtons).toBe(3);
  });
});
