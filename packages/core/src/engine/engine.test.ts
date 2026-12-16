import { describe, expect, test } from 'vitest';
import { body, generateScript, hotkey, oneShot, str } from './ahk.js';
import { defaultMap } from './defaults.js';
import { validateMap } from './validate.js';

describe('validateMap', () => {
  test('the default map is valid', () => expect(validateMap(defaultMap())).toEqual([]));

  test('catches what would break the mouse', () => {
    const m = defaultMap();
    m.apps[0].orbit.push('copy', 'paste', 'undo');
    m.apps[0].bindings.push({ control: 'left', action: 'copy' }, { control: 'middle', action: 'nope' });
    m.library.push({ id: 'bad', name: 'Bad', kind: 'sharex', value: 'Upload' });
    const e = validateMap(m).join('\n');
    expect(e).toMatch(/up to 6/);
    expect(e).toMatch(/need a modifier/);
    expect(e).toMatch(/missing action "nope"/);
    expect(e).toMatch(/no capture "Upload"/);
  });
});

describe('ahk', () => {
  test('hotkeys cover side buttons and tilt, modifiers in AHK order', () => {
    expect(hotkey('back')).toBe('XButton1');
    expect(hotkey('tilt-right', ['shift', 'ctrl'])).toBe('^+WheelRight');
    expect(hotkey('hold-middle')).toBeNull();
  });

  test('strings are escaped', () => {
    expect(str('a"b`c')).toBe('"a`"b``c"');
    expect(body({ kind: 'text', value: 'x' })).toContain('A_Clipboard := "x"');
  });

  test('generated script wires the defaults', () => {
    const s = generateScript(defaultMap());
    expect(s).toContain('BIND["global|hold-middle"] := "F_orbit"');
    expect(s).toContain('BIND["global|XButton1"] := "F_back"');
    expect(s).toContain('$XButton1:: Fire("XButton1")');
    expect(s).not.toContain('$RButton::'); // right click is never taken over
    expect(s).toContain('Send "^!+{F23}"');
    expect(s).not.toContain('F_shot_region()'); // orbit-only actions are run by the orbit, not the script
  });

  test('one-shot refocuses the previous window', () => {
    const s = oneShot({ id: 'copy', name: 'Copy', kind: 'keys', value: '^c' }, { hwnd: 42 });
    expect(s).toContain('WinActivate "ahk_id 42"');
    expect(s.trim().endsWith('ExitApp')).toBe(true);
  });
});
