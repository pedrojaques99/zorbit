// The mapping engine on this machine: the map on disk, the generated AutoHotkey script and the
// resident AHK process. AutoHotkey does the input work; this file only writes and supervises it.
import { app } from 'electron';
import { execFile, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { defaultMap, generateScript, oneShot, validateMap, type Action, type MouseMap } from '@orbit-mouse/core';

const dir = () => app.getPath('userData');
const mapFile = () => join(dir(), 'mouse-map.json');
const scriptFile = () => join(dir(), 'orbit-mouse.ahk');

export function loadMap(): MouseMap {
  try {
    const m = JSON.parse(readFileSync(mapFile(), 'utf8')) as MouseMap;
    if (m.version === 1) return m;
  } catch { /* first run */ }
  return defaultMap();
}

function writeAtomic(file: string, text: string) {
  mkdirSync(dir(), { recursive: true });
  writeFileSync(file + '.tmp', text);
  renameSync(file + '.tmp', file);
}

const ps = (cmd: string) => new Promise<string>((res) =>
  execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', cmd], { windowsHide: true, timeout: 8000 }, (_e, out) => res(String(out ?? '').trim())));

/** PIDs of AutoHotkey processes running a given script name. */
async function ahkPids(scriptName: string): Promise<number[]> {
  const out = await ps(`Get-CimInstance Win32_Process -Filter "Name like 'AutoHotkey%'" | Where-Object { $_.CommandLine -like '*${scriptName}*' } | ForEach-Object { $_.ProcessId }`);
  return out.split(/\s+/).filter(Boolean).map(Number);
}

export interface EngineStatus {
  ahk: boolean; sharex: boolean; running: boolean;
  /** Another engine (the Jaques Studio one) already drives the mouse: two would fire twice. */
  conflict: string | null;
}

export async function status(m = loadMap()): Promise<EngineStatus> {
  const [mine, studio] = await Promise.all([ahkPids('orbit-mouse.ahk'), ahkPids('mouse.gerado.ahk')]);
  return {
    ahk: existsSync(m.settings.ahk), sharex: existsSync(m.settings.sharex),
    running: mine.length > 0, conflict: studio.length ? 'Jaques Studio is driving the mouse (mouse.gerado.ahk).' : null,
  };
}

/** Asks AutoHotkey itself whether the script parses, without running it. */
function check(ahk: string, file: string) {
  return new Promise<string | null>((res) => {
    execFile(ahk, ['/ErrorStdOut', '/Validate', file], { windowsHide: true, timeout: 10000 }, (e, _o, err) => res(e ? String(err || e.message).trim() : null));
  });
}

async function stop() {
  for (const pid of await ahkPids('orbit-mouse.ahk')) { try { process.kill(pid); } catch { /* gone */ } }
}

/** Saves the map, regenerates the script and (re)starts or stops the engine. */
export async function saveMap(m: MouseMap): Promise<{ errors: string[]; status: EngineStatus }> {
  const errors = validateMap(m);
  if (errors.length) return { errors, status: await status() };
  writeAtomic(mapFile(), JSON.stringify(m, null, 2));
  const st = await status(m);
  if (!m.settings.enabled || st.conflict || !st.ahk) { await stop(); return { errors: st.conflict && m.settings.enabled ? [st.conflict] : [], status: await status(m) }; }
  const draft = scriptFile() + '.check.ahk';
  writeAtomic(draft, generateScript(m));
  const bad = await check(m.settings.ahk, draft);
  if (bad) return { errors: [`AutoHotkey refused the script: ${bad}`], status: st };
  renameSync(draft, scriptFile());
  // #SingleInstance Force in the script replaces the running copy.
  spawn(m.settings.ahk, [scriptFile()], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
  return { errors: [], status: await status(m) };
}

/** Runs one action once, giving focus back to `hwnd` first. Script goes in through stdin. */
export function runAction(a: Action, m: MouseMap, ctx: { hwnd?: number; delayMs?: number } = {}) {
  return new Promise<void>((res, rej) => {
    const p = spawn(m.settings.ahk, ['/ErrorStdOut', '*'], { windowsHide: true, stdio: ['pipe', 'ignore', 'pipe'] });
    let err = '';
    p.stderr.on('data', (d) => { err += d; });
    p.on('error', rej);
    p.on('close', (code) => (code ? rej(new Error(err.trim() || `AutoHotkey exited ${code}`)) : res()));
    p.stdin.end(oneShot(a, { ...ctx, sharex: m.settings.sharex }));
  });
}

export async function startOnBoot() {
  const m = loadMap();
  if (m.settings.enabled) await saveMap(m);
}
