import { app, BrowserWindow, ipcMain, shell } from 'electron';
import { join } from 'node:path';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import uiohook from 'uiohook-napi';
import { detectMice } from '@orbit-mouse/core';
import type { Calibration, PartId } from '../shared/types';

const { uIOhook, WheelDirection } = uiohook;

// No local server, no remote content: the window talks to this process over IPC only.
let win: BrowserWindow | null = null;

const calibFile = () => join(app.getPath('userData'), 'calibration.json');
function readCalibrations(): Record<string, Calibration> {
  try { return JSON.parse(readFileSync(calibFile(), 'utf8')); } catch { return {}; }
}

/* Calibration: a global hook reports every button and wheel notch, from any window, so the user
 * can press buttons the OS or another tool would otherwise swallow. It runs only while the
 * calibration panel is open and never records position or keys. */
const BUTTONS: Record<number, PartId> = { 1: 'left', 2: 'right', 3: 'middle', 4: 'back', 5: 'forward' };
let hooking = false;
const send = (part: PartId) => win?.webContents.send('input', { part, at: Date.now() });
uIOhook.on('mousedown', (e) => { const p = BUTTONS[e.button as number]; if (p) send(p); });
uIOhook.on('wheel', (e) => {
  // libuiohook negates the Windows delta: a notch away from the user arrives as rotation < 0.
  if (e.direction === WheelDirection.VERTICAL) send(e.rotation < 0 ? 'wheel-up' : 'wheel-down');
  else send(e.rotation < 0 ? 'tilt-left' : 'tilt-right');
});
function hook(on: boolean) {
  if (on === hooking) return;
  hooking = on;
  if (on) uIOhook.start(); else uIOhook.stop();
}

ipcMain.handle('detect', () => detectMice());
ipcMain.handle('calibration:get', () => readCalibrations());
ipcMain.handle('calibration:listen', (_e, on: boolean) => hook(!!on));
ipcMain.handle('calibration:save', (_e, id: string, parts: PartId[]) => {
  if (!/^[0-9a-f]{4}:[0-9a-f]{4}$/.test(id) || !Array.isArray(parts)) throw new Error('bad calibration');
  const all = readCalibrations();
  all[id] = { parts: [...new Set(parts)], at: new Date().toISOString() };
  mkdirSync(app.getPath('userData'), { recursive: true });
  writeFileSync(calibFile(), JSON.stringify(all, null, 2));
  return all;
});

function createWindow() {
  win = new BrowserWindow({
    width: 1240, height: 780, minWidth: 980, minHeight: 640,
    backgroundColor: '#0d0e10', title: 'orbit-mouse', autoHideMenuBar: true,
    webPreferences: { preload: join(__dirname, '../preload/index.js'), sandbox: true, contextIsolation: true },
  });
  win.webContents.setWindowOpenHandler(({ url }) => { if (url.startsWith('https://')) shell.openExternal(url); return { action: 'deny' }; });
  win.on('closed', () => { win = null; hook(false); });
  if (process.env.ELECTRON_RENDERER_URL) win.loadURL(process.env.ELECTRON_RENDERER_URL);
  else win.loadFile(join(__dirname, '../renderer/index.html'));
}

app.whenReady().then(createWindow);
app.on('window-all-closed', () => { hook(false); app.quit(); });
