// USB vendor ids that make mice. Source: the public linux-usb.org usb.ids list.
// Unlisted vendors fall back to the HID manufacturer string.
export const VENDORS: Record<number, string> = {
  0x045e: 'Microsoft',
  0x046d: 'Logitech',
  0x03f0: 'HP',
  0x0b05: 'ASUS',
  0x0951: 'HyperX',
  0x1038: 'SteelSeries',
  0x1532: 'Razer',
  0x1b1c: 'Corsair',
  0x17ef: 'Lenovo',
  0x2717: 'Xiaomi',
  0x413c: 'Dell',
};

/**
 * Models whose PHYSICAL buttons we know (the HID descriptor often declares more).
 * Key: "vvvv:pppp" lowercase hex. Contributions: add a line, with the source of the count.
 */
export const KNOWN_MODELS: Record<string, { vendor: string; model: string; buttons: number; horizontalWheel?: boolean; shape?: 'symmetric' | 'ergonomic' | 'vertical' }> = {
  // Declares 5 buttons, has left, right and wheel click. Measured on a real unit, 2026-12.
  '2717:5070': { vendor: 'Xiaomi', model: 'Wireless Mouse 3 Colorful', buttons: 3, shape: 'symmetric' },
};
