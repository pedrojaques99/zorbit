import { app, BrowserWindow, Menu, Tray, ipcMain, nativeImage, shell } from 'electron';
import { join } from 'node:path';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { detectMice, readInput, registerSink, WM_INPUT, type MouseMap } from '@zorbit/core';
import type { Calibration } from '../shared/types';
import { loadMap, runAction, saveMap, startOnBoot, status } from './engine';
import { initOrbit } from './orbit';

// No local server, no remote content: the window talks to this process over IPC only.
let win: BrowserWindow | null = null;

const calibFile = () => join(app.getPath('userData'), 'calibration.json');
function readCalibrations(): Record<string, Calibration> {
  try { return JSON.parse(readFileSync(calibFile(), 'utf8')); } catch { return {}; }
}

/* Live input arrives through Raw Input on the main window, tagged with the device that sent it,
 * so each drawing lights up only for its own device. It never records position. */
function listen(w: BrowserWindow) {
  const hwnd = w.getNativeWindowHandle().readBigUInt64LE(0);
  const r = registerSink(hwnd);
  if (!r.ok) console.error('[input] mouse/keyboard registration refused');
  if (r.refused.length) console.error('[input] refused collections:', r.refused.join(' '));
  w.hookWindowMessage(WM_INPUT, (_wp, lp) => {
    for (const ev of readInput(lp.readBigUInt64LE(0))) w.webContents.send('input', ev);
  });
}

ipcMain.handle('detect', () => detectMice());
// 7Panel Studio owns the macro pad (its AHK sends F13–F24 and plays/opens what is configured).
// We only read its config to draw the keys the way 7Panel does; editing stays in 7Panel.
// Point SEVENPANEL_CONFIG at 7Panel's backend/keyboard_config.json to draw the pad's labels.
const SEVENPANEL_CONFIG = process.env.SEVENPANEL_CONFIG ?? '';
ipcMain.handle('sevenpanel:buttons', () => {
  if (!SEVENPANEL_CONFIG) return null;
  try { return JSON.parse(readFileSync(SEVENPANEL_CONFIG, 'utf8')).buttons ?? null; } catch { return null; }
});
ipcMain.handle('calibration:get', () => readCalibrations());
ipcMain.handle('map:get', async () => { const map = loadMap(); return { map, status: await status(map) }; });
ipcMain.handle('map:save', (_e, map: MouseMap) => saveMap(map));
ipcMain.handle('action:test', async (_e, id: string) => {
  const map = loadMap();
  const a = map.library.find((x) => x.id === id);
  if (!a || a.kind === 'orbit') return;
  // Keys and text need the app you want to test them in: two seconds to click into it.
  await runAction(a, map, { delayMs: a.kind === 'keys' || a.kind === 'text' ? 2000 : 0 });
});
ipcMain.handle('calibration:save', (_e, id: string, patch: Omit<Calibration, 'at'>) => {
  if (!/^[0-9a-f]{4}:[0-9a-f]{4}$/.test(id) || typeof patch !== 'object') throw new Error('bad calibration');
  const all = readCalibrations();
  all[id] = { ...all[id], ...patch, at: new Date().toISOString() };
  mkdirSync(app.getPath('userData'), { recursive: true });
  writeFileSync(calibFile(), JSON.stringify(all, null, 2));
  return all;
});

function createWindow() {
  if (win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); return; }
  win = new BrowserWindow({
    width: 1240, height: 780, minWidth: 980, minHeight: 640,
    backgroundColor: '#0d0e10', title: 'zorbit', autoHideMenuBar: true,
    webPreferences: { preload: join(__dirname, '../preload/index.js'), sandbox: true, contextIsolation: true },
  });
  win.webContents.setWindowOpenHandler(({ url }) => { if (url.startsWith('https://')) shell.openExternal(url); return { action: 'deny' }; });
  win.on('closed', () => { win = null; });
  // Renderer errors land in the terminal too: a blank window otherwise says nothing.
  win.webContents.on('console-message', (e) => { if (e.level === 'error' || e.level === 'warning') console.error('[renderer]', e.message); });
  listen(win);
  // ORBIT_DEVICE=1532:011b opens on that device (used by scripts/shot.ps1).
  const hash = process.env.ORBIT_DEVICE ? `device=${process.env.ORBIT_DEVICE}` : '';
  if (process.env.ELECTRON_RENDERER_URL) win.loadURL(process.env.ELECTRON_RENDERER_URL + (hash ? '#' + hash : ''));
  else win.loadFile(join(__dirname, '../renderer/index.html'), { hash });
}

/* The orbit lives in this process, so zorbit keeps running in the tray after the window closes.
 * `--hidden` starts it there (at login), with no window. */
let tray: Tray | null = null;

/** Tray icon drawn in code (a ring with a dot in orbit), so there is no asset to ship. */
function trayIcon() {
  const n = 32, buf = Buffer.alloc(n * n * 4);
  const put = (x: number, y: number, a: number) => { const i = (y * n + x) * 4; buf[i] = buf[i + 1] = buf[i + 2] = 255; buf[i + 3] = Math.max(buf[i + 3], a); };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const d = Math.hypot(x + 0.5 - 16, y + 0.5 - 16), dot = Math.hypot(x + 0.5 - 25, y + 0.5 - 7);
    const ring = 1 - Math.min(1, Math.abs(d - 10) / 1.6), sat = 1 - Math.min(1, Math.max(0, dot - 3.2));
    put(x, y, Math.round(255 * Math.max(0, ring, sat)));
  }
  return nativeImage.createFromBitmap(buf, { width: n, height: n });
}

function createTray() {
  tray = new Tray(trayIcon());
  tray.setToolTip('zorbit');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Open zorbit', click: createWindow },
    { type: 'separator' },
    { label: 'Quit', click: () => app.quit() },
  ]));
  tray.on('click', createWindow);
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', (_e, argv) => { if (!argv.includes('--hidden')) createWindow(); });
  app.whenReady().then(() => {
    createTray();
    if (!process.argv.includes('--hidden')) createWindow();
    initOrbit();
    startOnBoot().catch((e) => console.error('[engine]', e));
  });
  app.on('window-all-closed', () => { /* stays in the tray: the orbit still needs this process */ });
}
