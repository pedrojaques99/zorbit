// Finds pointing devices on Windows with no driver and no admin: Raw Input lists them, and the
// HID API reads what each one declares (product string, buttons). Both are plain user32/hid calls
// through koffi, so there is no native build and no PowerShell in the hot path.
//
// What the OS can tell, and what it cannot:
// - The model name and the VID/PID are reliable.
// - The button count is what the device DECLARES, not what it has. A Xiaomi Wireless Mouse 3
//   declares 5 and has 3. Treat it as an upper bound; the calibration step (press each button)
//   gives the physical count.
// - Keyboards and macro pads often carry a mouse collection too (a BlackWidow declares a 3-button
//   mouse). They are returned, flagged with `sharesKeyboard`, and ranked below real mice.
import koffi from 'koffi';
import type { RawPointer } from './types.js';

const RIM_TYPEMOUSE = 0;
const RIM_TYPEKEYBOARD = 1;
const RIDI_DEVICENAME = 0x20000007;
const RIDI_DEVICEINFO = 0x2000000b;
const HIDP_STATUS_SUCCESS = 0x00110000;
const INVALID_HANDLE = -1n;

let api: ReturnType<typeof bind> | null = null;

function bind() {
  const user32 = koffi.load('user32.dll');
  const kernel32 = koffi.load('kernel32.dll');
  const hid = koffi.load('hid.dll');
  return {
    GetRawInputDeviceList: user32.func('uint32_t __stdcall GetRawInputDeviceList(void *list, _Inout_ uint32_t *num, uint32_t cb)'),
    GetRawInputDeviceInfoW: user32.func('uint32_t __stdcall GetRawInputDeviceInfoW(uintptr_t dev, uint32_t cmd, void *data, _Inout_ uint32_t *size)'),
    CreateFileW: kernel32.func('intptr_t __stdcall CreateFileW(const char16_t *name, uint32_t access, uint32_t share, void *sa, uint32_t disp, uint32_t flags, void *tpl)'),
    CloseHandle: kernel32.func('bool __stdcall CloseHandle(intptr_t h)'),
    HidD_GetProductString: hid.func('bool __stdcall HidD_GetProductString(intptr_t h, void *buf, uint32_t len)'),
    HidD_GetManufacturerString: hid.func('bool __stdcall HidD_GetManufacturerString(intptr_t h, void *buf, uint32_t len)'),
    HidD_GetPreparsedData: hid.func('bool __stdcall HidD_GetPreparsedData(intptr_t h, _Out_ intptr_t *pp)'),
    HidD_FreePreparsedData: hid.func('bool __stdcall HidD_FreePreparsedData(intptr_t pp)'),
    HidP_GetCaps: hid.func('int32_t __stdcall HidP_GetCaps(intptr_t pp, void *caps)'),
    HidP_GetButtonCaps: hid.func('int32_t __stdcall HidP_GetButtonCaps(int32_t type, void *caps, _Inout_ uint16_t *len, intptr_t pp)'),
  };
}

/** `\\?\HID#VID_2717&PID_5070&MI_00&Col01#...` and Bluetooth `VID&0002046d_PID&b023` alike. */
export function parseIds(path: string): { vid: number; pid: number } | null {
  const m = /VID[_&](?:[0-9a-f]{4})?([0-9a-f]{4})[_&]PID[_&]([0-9a-f]{4})/i.exec(path);
  return m ? { vid: parseInt(m[1], 16), pid: parseInt(m[2], 16) } : null;
}

function wstr(buf: Buffer): string {
  const s = buf.toString('utf16le');
  const end = s.indexOf('\0');
  return (end >= 0 ? s.slice(0, end) : s).trim();
}

function deviceName(a: NonNullable<typeof api>, dev: bigint): string {
  const size = [0];
  a.GetRawInputDeviceInfoW(dev, RIDI_DEVICENAME, null, size);
  if (!size[0]) return '';
  const buf = Buffer.alloc(size[0] * 2 + 2);
  a.GetRawInputDeviceInfoW(dev, RIDI_DEVICENAME, buf, size);
  return wstr(buf);
}

/** RID_DEVICE_INFO is 32 bytes; the mouse half of the union starts at 8. */
function mouseInfo(a: NonNullable<typeof api>, dev: bigint) {
  const buf = Buffer.alloc(32);
  buf.writeUInt32LE(32, 0);
  const size = [32];
  if (a.GetRawInputDeviceInfoW(dev, RIDI_DEVICEINFO, buf, size) === 0xffffffff) return null;
  return { buttons: buf.readUInt32LE(12), sampleRate: buf.readUInt32LE(16), hasHorizontalWheel: buf.readInt32LE(20) !== 0 };
}

/** Opens the collection with zero access (allowed even for mice) and reads its HID declaration. */
function hidInfo(a: NonNullable<typeof api>, path: string) {
  const out = { product: '', manufacturer: '', declaredButtons: null as number | null };
  const h = BigInt(a.CreateFileW(path, 0, 3, null, 3, 0, null));
  if (h === INVALID_HANDLE) return out;
  try {
    const s = Buffer.alloc(512);
    if (a.HidD_GetProductString(h, s, s.length)) out.product = wstr(s);
    s.fill(0);
    if (a.HidD_GetManufacturerString(h, s, s.length)) out.manufacturer = wstr(s);
    const pp = [0n];
    if (a.HidD_GetPreparsedData(h, pp)) {
      try {
        // HIDP_CAPS: NumberInputButtonCaps is the USHORT at offset 46.
        const caps = Buffer.alloc(64);
        if (a.HidP_GetCaps(pp[0], caps) === HIDP_STATUS_SUCCESS) {
          const n = caps.readUInt16LE(46);
          if (n) {
            // HIDP_BUTTON_CAPS is 72 bytes: UsagePage@0, IsRange@12, UsageMin/Max (or Usage)@56/58.
            const bc = Buffer.alloc(72 * n);
            const len = [n];
            if (a.HidP_GetButtonCaps(0, bc, len, pp[0]) === HIDP_STATUS_SUCCESS) {
              let total = 0;
              for (let i = 0; i < len[0]; i++) {
                const o = i * 72;
                if (bc.readUInt16LE(o) !== 0x09) continue; // Button usage page
                total += bc.readUInt8(o + 12) ? bc.readUInt16LE(o + 58) - bc.readUInt16LE(o + 56) + 1 : 1;
              }
              out.declaredButtons = total;
            }
          }
        }
      } finally { a.HidD_FreePreparsedData(pp[0]); }
    }
  } finally { a.CloseHandle(h); }
  return out;
}

/** Every Raw Input mouse collection, raw. Ranking and naming happen in detect.ts. */
export function listRawPointers(): RawPointer[] {
  if (process.platform !== 'win32') return [];
  api ??= bind();
  const a = api;
  const ITEM = 16; // RAWINPUTDEVICELIST on x64: HANDLE (8) + DWORD (4) + padding
  const count = [0];
  a.GetRawInputDeviceList(null, count, ITEM);
  if (!count[0]) return [];
  const list = Buffer.alloc(count[0] * ITEM);
  const got = a.GetRawInputDeviceList(list, count, ITEM);
  if (got === 0xffffffff) return [];

  const devices = Array.from({ length: got }, (_, i) => ({ handle: list.readBigUInt64LE(i * ITEM), type: list.readUInt32LE(i * ITEM + 8) }));
  const keyboardIds = new Set<string>();
  for (const d of devices) {
    if (d.type !== RIM_TYPEKEYBOARD) continue;
    const ids = parseIds(deviceName(a, d.handle));
    if (ids) keyboardIds.add(`${ids.vid}:${ids.pid}`);
  }

  const out: RawPointer[] = [];
  for (const d of devices) {
    if (d.type !== RIM_TYPEMOUSE) continue;
    const path = deviceName(a, d.handle);
    const ids = parseIds(path);
    if (!ids) continue; // RDP / virtual pointer without a hardware id
    const info = mouseInfo(a, d.handle);
    const h = hidInfo(a, path);
    out.push({
      path, vid: ids.vid, pid: ids.pid,
      bluetooth: /\{00001124-0000-1000-8000-00805f9b34fb\}|BTHLE|BTH/i.test(path),
      product: h.product, manufacturer: h.manufacturer,
      declaredButtons: h.declaredButtons ?? info?.buttons ?? null,
      hasHorizontalWheel: info?.hasHorizontalWheel ?? false,
      sharesKeyboard: keyboardIds.has(`${ids.vid}:${ids.pid}`),
    });
  }
  return out;
}
