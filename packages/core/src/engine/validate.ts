import { SHAREX_CAPTURES } from './ahk.js';
import { CONTROLS, KINDS, MODS, type MouseMap } from './types.js';

/** Every problem in the map, in words a person can act on. Empty = valid. */
export function validateMap(m: MouseMap): string[] {
  const err: string[] = [];
  if (!m || m.version !== 1) return ['Unknown map version.'];
  const ids = new Set<string>();
  for (const a of m.library) {
    if (!/^[a-z0-9-]+$/.test(a.id)) err.push(`Action id "${a.id}" may only use a-z, 0-9 and dashes.`);
    if (ids.has(a.id)) err.push(`Two actions share the id "${a.id}".`);
    ids.add(a.id);
    if (!a.name?.trim()) err.push(`Action "${a.id}" has no name.`);
    if (!(KINDS as readonly string[]).includes(a.kind)) err.push(`Action "${a.name}" has an unknown kind.`);
    if (a.kind === 'sharex' && !(SHAREX_CAPTURES as readonly string[]).includes(a.value)) err.push(`"${a.name}": ShareX has no capture "${a.value}".`);
    if (a.kind === 'orbit' && a.id !== 'orbit') err.push('Only the action with id "orbit" may open the orbit.');
    if (a.kind !== 'orbit' && !a.value?.trim()) err.push(`"${a.name}" is empty.`);
  }
  if (!m.apps.some((a) => a.id === 'global')) err.push('The "All apps" profile is missing.');
  const appIds = new Set<string>();
  for (const app of m.apps) {
    if (appIds.has(app.id)) err.push(`Two profiles share the id "${app.id}".`);
    appIds.add(app.id);
    if (app.id !== 'global' && !app.exes.length) err.push(`${app.name}: add at least one program (.exe).`);
    if (app.orbit.length > 6) err.push(`${app.name}: the orbit holds up to 6 actions.`);
    for (const o of app.orbit) if (!ids.has(o)) err.push(`${app.name}: the orbit uses a missing action "${o}".`);
    const seen = new Set<string>();
    for (const b of app.bindings) {
      if (!(CONTROLS as readonly string[]).includes(b.control)) err.push(`${app.name}: unknown control "${b.control}".`);
      if (!ids.has(b.action)) err.push(`${app.name}: a control uses a missing action "${b.action}".`);
      const mods = b.mods ?? [];
      if (mods.some((x) => !(MODS as readonly string[]).includes(x))) err.push(`${app.name}: unknown modifier.`);
      if (mods.length && (b.control === 'hold-middle' || b.control.startsWith('gesture-'))) err.push(`${app.name}: holds and gestures take no modifier keys.`);
      if ((b.control === 'left' || b.control === 'right') && !mods.length) err.push(`${app.name}: left and right click need a modifier, or the mouse stops clicking.`);
      const key = b.control + '|' + [...mods].sort().join('+');
      if (seen.has(key)) err.push(`${app.name}: the same control is bound twice.`);
      seen.add(key);
    }
  }
  for (const k of m.keyboard) {
    if (!/^[#^!+<>*~$]*[\w{}]+$/.test(k.key)) err.push(`Keyboard shortcut "${k.key}" is not valid.`);
    if (!ids.has(k.action)) err.push(`Keyboard shortcut "${k.key}" uses a missing action.`);
  }
  return err;
}
