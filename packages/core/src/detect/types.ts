/** One mouse collection as the OS reports it, before ranking. */
export interface RawPointer {
  path: string;
  vid: number;
  pid: number;
  bluetooth: boolean;
  /** HID product string, e.g. "Xiaomi Wireless Mouse 3 Colorful". Empty when the device has none. */
  product: string;
  manufacturer: string;
  /** What the HID descriptor declares. An upper bound: see detect/windows.ts. */
  declaredButtons: number | null;
  hasHorizontalWheel: boolean;
  /** The same VID:PID also exposes a keyboard: a keyboard, macro pad or a receiver with media keys. */
  sharesKeyboard: boolean;
}

export interface DetectedMouse {
  /** Stable key for settings: "2717:5070". */
  id: string;
  vid: number;
  pid: number;
  vendor: string;
  model: string;
  connection: 'usb' | 'bluetooth';
  declaredButtons: number | null;
  /** Best guess of physical buttons before calibration (known model, else declared, capped). */
  likelyButtons: number;
  hasHorizontalWheel: boolean;
  /** 0–1. The first item of `detectMice()` is the best guess for "the user's mouse". */
  confidence: number;
  why: string[];
  sharesKeyboard: boolean;
  collections: number;
}
