// Per-device input through Windows Raw Input. A global hook (uiohook, AHK) sees a key but not WHICH
// keyboard sent it; Raw Input delivers the device handle with every event, so the macro pad, the
// keyboard and the mouse each light up on their own drawing.
//
// Use: registerSink(hwnd) once, then feed every WM_INPUT lParam to readInput(). In Electron:
//   win.hookWindowMessage(WM_INPUT, (_w, l) => readInput(l.readBigUInt64LE(0)))
//
// Vendor collections (usage page >= 0xFF00) and consumer controls are registered too: keys like a
// Razer's M1–M5 may arrive there as raw HID reports instead of keystrokes.
import koffi from 'koffi';
import { parseIds } from '../detect/windows.js';

export const WM_INPUT = 0x00ff;
const RID_INPUT = 0x10000003;
const RIDEV_INPUTSINK = 0x00000100;
const RIDI_DEVICENAME = 0x20000007;
const RIDI_DEVICEINFO = 0x2000000b;
const RIM_TYPEMOUSE = 0, RIM_TYPEKEYBOARD = 1, RIM_TYPEHID = 2;
const HEADER = 24; // RAWINPUTHEADER on x64

export type RawEvent =
  | { kind: 'button'; device: string; button: 'left' | 'right' | 'middle' | 'back' | 'forward'; down: boolean }
  | { kind: 'wheel'; device: string; axis: 'vertical' | 'horizontal'; delta: number }
  | { kind: 'key'; device: string; vkey: number; scan: number; e0: boolean; down: boolean }
  | { kind: 'hid'; device: string; usagePage: number; usage: number; report: string };

let api: ReturnType<typeof bind> | null = null;
function bind() {
  const u = koffi.load('user32.dll');
  return {
    RegisterRawInputDevices: u.func('bool __stdcall RegisterRawInputDevices(void *devs, uint32_t num, uint32_t cb)'),
    GetRawInputData: u.func('uint32_t __stdcall GetRawInputData(uintptr_t h, uint32_t cmd, void *data, _Inout_ uint32_t *size, uint32_t cbHeader)'),
    GetRawInputDeviceInfoW: u.func('uint32_t __stdcall GetRawInputDeviceInfoW(uintptr_t dev, uint32_t cmd, void *data, _Inout_ uint32_t *size)'),
    GetRawInputDeviceList: u.func('uint32_t __stdcall GetRawInputDeviceList(void *list, _Inout_ uint32_t *num, uint32_t cb)'),
  };
}
const A = () => (api ??= bind());

const ids = new Map<bigint, string>();
function deviceId(h: bigint): string {
  let id = ids.get(h);
  if (id !== undefined) return id;
  const size = [0];
  A().GetRawInputDeviceInfoW(h, RIDI_DEVICENAME, null, size);
  const buf = Buffer.alloc(size[0] * 2 + 2);
  A().GetRawInputDeviceInfoW(h, RIDI_DEVICENAME, buf, size);
  const p = parseIds(buf.toString('utf16le'));
  id = p ? `${p.vid.toString(16).padStart(4, '0')}:${p.pid.toString(16).padStart(4, '0')}` : 'unknown';
  ids.set(h, id);
  return id;
}

/** Usage page/usage of every HID (non mouse, non keyboard) collection worth listening to. */
function hidCollections(): [number, number][] {
  const ITEM = 16, n = [0];
  A().GetRawInputDeviceList(null, n, ITEM);
  const list = Buffer.alloc(n[0] * ITEM);
  const got = A().GetRawInputDeviceList(list, n, ITEM);
  const out = new Map<string, [number, number]>();
  for (let i = 0; i < got; i++) {
    if (list.readUInt32LE(i * ITEM + 8) !== RIM_TYPEHID) continue;
    const info = Buffer.alloc(32); info.writeUInt32LE(32, 0);
    if (A().GetRawInputDeviceInfoW(list.readBigUInt64LE(i * ITEM), RIDI_DEVICEINFO, info, [32]) === 0xffffffff) continue;
    // RID_DEVICE_INFO_HID: dwVendorId@8 dwProductId@12 dwVersionNumber@16 usUsagePage@20 usUsage@22
    const page = info.readUInt16LE(20), usage = info.readUInt16LE(22);
    if (page >= 0xff00 || page === 0x0c) out.set(`${page}:${usage}`, [page, usage]);
  }
  return [...out.values()];
}

function register(hwnd: bigint, page: number, usage: number): boolean {
  const buf = Buffer.alloc(16); // RAWINPUTDEVICE x64: USHORT page, USHORT usage, DWORD flags, HWND target
  buf.writeUInt16LE(page, 0);
  buf.writeUInt16LE(usage, 2);
  buf.writeUInt32LE(RIDEV_INPUTSINK, 4);
  buf.writeBigUInt64LE(hwnd, 8);
  return A().RegisterRawInputDevices(buf, 1, 16);
}

/**
 * Starts delivering WM_INPUT for mice, keyboards and vendor collections to `hwnd`, even unfocused.
 * One collection per call: Windows refuses the whole batch if any single entry is refused, and
 * some vendor pages are. Returns what was refused, as "page:usage" in hex.
 */
export function registerSink(hwnd: bigint): { ok: boolean; refused: string[] } {
  const pairs: [number, number][] = [[0x01, 0x02], [0x01, 0x06], ...hidCollections()];
  const refused = pairs.filter(([p, u]) => !register(hwnd, p, u)).map(([p, u]) => `${p.toString(16)}:${u.toString(16)}`);
  return { ok: !refused.includes('1:2') && !refused.includes('1:6'), refused };
}

const BUTTONS: [number, number, 'left' | 'right' | 'middle' | 'back' | 'forward'][] = [
  [0x0001, 0x0002, 'left'], [0x0004, 0x0008, 'right'], [0x0010, 0x0020, 'middle'], [0x0040, 0x0080, 'back'], [0x0100, 0x0200, 'forward'],
];

/** Decodes one WM_INPUT. Returns every event in it (a mouse packet can carry several). */
export function readInput(lParam: bigint): RawEvent[] {
  const size = [0];
  A().GetRawInputData(lParam, RID_INPUT, null, size, HEADER);
  if (!size[0]) return [];
  const b = Buffer.alloc(size[0]);
  if (A().GetRawInputData(lParam, RID_INPUT, b, size, HEADER) === 0xffffffff) return [];
  const type = b.readUInt32LE(0);
  const device = deviceId(b.readBigUInt64LE(8));
  const out: RawEvent[] = [];
  if (type === RIM_TYPEMOUSE) {
    const flags = b.readUInt16LE(HEADER + 4), data = b.readInt16LE(HEADER + 6);
    for (const [down, up, button] of BUTTONS) {
      if (flags & down) out.push({ kind: 'button', device, button, down: true });
      if (flags & up) out.push({ kind: 'button', device, button, down: false });
    }
    if (flags & 0x0400) out.push({ kind: 'wheel', device, axis: 'vertical', delta: data });
    if (flags & 0x0800) out.push({ kind: 'wheel', device, axis: 'horizontal', delta: data });
  } else if (type === RIM_TYPEKEYBOARD) {
    const scan = b.readUInt16LE(HEADER), kf = b.readUInt16LE(HEADER + 2), vkey = b.readUInt16LE(HEADER + 6);
    if (vkey !== 0xff) out.push({ kind: 'key', device, vkey, scan, e0: !!(kf & 2), down: !(kf & 1) });
  } else if (type === RIM_TYPEHID) {
    const each = b.readUInt32LE(HEADER), count = b.readUInt32LE(HEADER + 4);
    for (let i = 0; i < count; i++) {
      out.push({ kind: 'hid', device, usagePage: 0, usage: 0, report: b.subarray(HEADER + 8 + i * each, HEADER + 8 + (i + 1) * each).toString('hex') });
    }
  }
  return out;
}
