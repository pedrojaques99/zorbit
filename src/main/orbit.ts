// The orbit: hold the wheel still and the actions of the app in front open around the cursor.
// AutoHotkey writes the front window to %TEMP% and sends ORBIT_OPEN; on release it sends
// ORBIT_RELEASE. This window aims by angle from the cursor, like the component does by pointer.
//
// It closes by itself when you give up: releasing with nothing aimed, or moving the cursor away
// from the arc. A menu you summoned with one gesture should not wait for a second one.
import { BrowserWindow, globalShortcut, ipcMain, screen } from 'electron';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { ORBIT_TARGET_FILE, type Action } from '@orbit-mouse/core';
import { loadMap, runAction } from './engine';

// Must match src/renderer/src/orbit.tsx and the @visant/orbit-menu defaults.
const W = 320, H = 280, CX = 160, CY = 170, RADIUS = 100, SPREAD = 160;
const DEAD = RADIUS * 0.45;   // releasing nearer than this to the centre aims at nothing
const AWAY = RADIUS * 2.2;    // further than this, the cursor left the arc: close
const OPEN = 'Control+Alt+Shift+F22', RELEASE = 'Control+Alt+Shift+F23';

let win: BrowserWindow | null = null;
let actions: Action[] = [];
let target: { exe: string; hwnd: number } | null = null;
let shownAt = 0, aimTimer: NodeJS.Timeout | undefined, lastAim: number | null | undefined;

function create() {
  win = new BrowserWindow({
    width: W, height: H, frame: false, transparent: true, resizable: false, movable: false,
    alwaysOnTop: true, skipTaskbar: true, show: false, hasShadow: false, focusable: true,
    webPreferences: { preload: join(__dirname, '../preload/orbit.js'), sandbox: true, contextIsolation: true },
  });
  win.setAlwaysOnTop(true, 'screen-saver');
  if (process.env.ELECTRON_RENDERER_URL) win.loadURL(process.env.ELECTRON_RENDERER_URL + '/orbit.html');
  else win.loadFile(join(__dirname, '../renderer/orbit.html'));
  win.on('blur', () => { if (Date.now() - shownAt > 300) hide(); });
  win.on('closed', () => { win = null; });
}

function hide() {
  clearInterval(aimTimer);
  if (win && !win.isDestroyed() && win.isVisible()) win.hide();
}

function distance() {
  const c = screen.getCursorScreenPoint(), b = win!.getBounds();
  return { dx: c.x - (b.x + CX), dy: c.y - (b.y + CY) };
}

function aimed(): number | null {
  if (!win?.isVisible() || !actions.length) return null;
  const { dx, dy } = distance();
  if (Math.hypot(dx, dy) < DEAD) return null;
  const n = actions.length;
  const angles = n === 1 ? [-90] : actions.map((_, i) => -90 - SPREAD / 2 + (SPREAD * i) / (n - 1));
  const a = (Math.atan2(dy, dx) * 180) / Math.PI;
  let best = 0, min = Infinity;
  angles.forEach((t, i) => { const d = Math.abs(((a - t + 540) % 360) - 180); if (d < min) { min = d; best = i; } });
  return min <= 50 ? best : null;
}

function follow() {
  clearInterval(aimTimer);
  lastAim = undefined;
  aimTimer = setInterval(() => {
    if (!win?.isVisible()) return clearInterval(aimTimer);
    const { dx, dy } = distance();
    if (Math.hypot(dx, dy) > AWAY) return hide();
    const i = aimed();
    if (i !== lastAim) { lastAim = i; win.webContents.send('orbit:aim', i); }
  }, 33);
}

function open() {
  const map = loadMap();
  try { target = JSON.parse(readFileSync(join(tmpdir(), ORBIT_TARGET_FILE), 'utf8')); } catch { target = null; }
  const exe = target?.exe?.toLowerCase() ?? '';
  const profile = map.apps.find((a) => a.exes.some((e) => e.toLowerCase() === exe)) ?? map.apps.find((a) => a.id === 'global')!;
  const global = map.apps.find((a) => a.id === 'global')!;
  const ids = profile.orbit.length ? profile.orbit : global.orbit;
  const lib = new Map(map.library.map((a) => [a.id, a]));
  actions = ids.map((id) => lib.get(id)).filter((a): a is Action => !!a && a.kind !== 'orbit');
  if (!actions.length) return;

  if (!win || win.isDestroyed()) create();
  const c = screen.getCursorScreenPoint();
  const area = screen.getDisplayNearestPoint(c).workArea;
  const x = Math.min(Math.max(c.x - CX, area.x), area.x + area.width - W);
  const y = Math.min(Math.max(c.y - CY, area.y), area.y + area.height - H);
  win!.setBounds({ x, y, width: W, height: H });
  const send = () => win!.webContents.send('orbit:open', { profile: profile.name, actions: actions.map((a) => ({ id: a.id, name: a.name, icon: a.icon })) });
  if (win!.webContents.isLoading()) win!.webContents.once('did-finish-load', send); else send();
  shownAt = Date.now();
  win!.show();
  win!.focus();
  follow();
}

async function run(id: string) {
  const a = actions.find((x) => x.id === id);
  hide();
  if (!a) return;
  try { await runAction(a, loadMap(), { hwnd: target?.hwnd }); }
  catch (e) { console.error('[orbit]', (e as Error).message); }
}

/** Released the wheel: aimed = fire it; nothing aimed = you gave up, close. */
function release() {
  if (!win?.isVisible()) return;
  const i = aimed();
  if (i === null) hide(); else run(actions[i].id);
}

export function initOrbit() {
  globalShortcut.register(OPEN, open);
  globalShortcut.register(RELEASE, release);
  ipcMain.handle('orbit:run', (_e, id: string) => run(id));
  ipcMain.on('orbit:close', hide);
}
