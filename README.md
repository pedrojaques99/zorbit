# orbit-mouse

Finds any mouse on Windows, counts its buttons, draws your model and lets you map every button,
the wheel and gestures per app. Hold the wheel and an **orbit** of actions opens around the cursor.

- **Detection** through Raw Input + HID (via [koffi](https://koffi.dev), no native build): vendor,
  model, declared buttons, and a list of known models for devices that under-report.
- **A drawing of your mouse** with labelled callouts, lit live as you press each button.
- **Per-app profiles** with Ctrl/Shift/Alt layers, hold-wheel orbit and right-drag gestures.
- **Engine**: generates an [AutoHotkey v2](https://www.autohotkey.com) script and validates it
  with AutoHotkey itself before running it.
- **Keyboards too**: per-device input (a Razer's M1–M5 can be learned), and a 12-key macro pad.
- Screenshots through [ShareX](https://getsharex.com) when it is installed.

## Requirements

Windows 10/11, Node 20+, AutoHotkey v2 (for the mapping engine). ShareX is optional.

## Run

```sh
npm install
npm run dev        # the app
npm run detect     # list pointing devices from the terminal
npm test           # detection, engine and orbit tests (AHK validation runs when AHK is installed)
```

## Layout

- `packages/core` — detection, the AHK generator, Raw Input decoding and the orbit aim math. No UI.
- `src/main` — Electron main: device detection, the engine process, the orbit overlay.
- `src/renderer` — the app and the orbit overlay (React, Tailwind).

The macro pad drawing reads 7Panel Studio's `keyboard_config.json` when
`SEVENPANEL_CONFIG` points at it; without it, keys show their codes.

## License

MIT
