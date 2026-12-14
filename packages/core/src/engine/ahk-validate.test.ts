// The generated script must parse in the real AutoHotkey, not only look right. Runs /Validate
// (parses, never executes); skipped where AutoHotkey v2 is not installed.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { generateScript, oneShot } from './ahk.js';
import { defaultMap } from './defaults.js';

const AHK = 'C:\\Program Files\\AutoHotkey\\v2\\AutoHotkey64.exe';
const validate = (src: string) => {
  const f = join(mkdtempSync(join(tmpdir(), 'om-')), 's.ahk');
  writeFileSync(f, src);
  execFileSync(AHK, ['/ErrorStdOut', '/Validate', f], { stdio: 'pipe', timeout: 15000 });
};

describe.skipIf(!existsSync(AHK))('AutoHotkey accepts', () => {
  test('the check itself catches a broken script', () => expect(() => validate('#Requires AutoHotkey v2.0\nMsgBox("x"')).toThrow());
  test('the resident script from the default map', () => expect(() => validate(generateScript(defaultMap()))).not.toThrow());
  test('a script with every control kind bound', () => {
    const m = defaultMap();
    m.apps[0].bindings.push(
      { control: 'middle', mods: ['ctrl'], action: 'copy' }, { control: 'tilt-left', action: 'undo' },
      { control: 'wheel-up', mods: ['alt'], action: 'redo' }, { control: 'left', mods: ['shift', 'ctrl'], action: 'paste' },
    );
    m.keyboard.push({ key: '#+s', action: 'shot-region' });
    m.library.push({ id: 'say', name: 'Say', kind: 'text', value: 'quote " and `tick` and\nnewline' });
    m.apps[0].bindings.push({ control: 'right', mods: ['alt'], action: 'say' });
    expect(() => validate(generateScript(m))).not.toThrow();
  });
  test('every one-shot action in the library', () => {
    for (const a of defaultMap().library) if (a.kind !== 'orbit') expect(() => validate(oneShot(a, { hwnd: 1 }))).not.toThrow();
  });
});
