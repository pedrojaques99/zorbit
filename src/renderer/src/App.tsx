import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Action, Control, Mod, MouseMap, RawEvent } from '@orbit-mouse/core';
import type { EngineStatus } from '../../main/engine';
import type { Calibration, DetectedMouse, PartId } from '../../shared/types';
import { MouseArt, type PartState, type Shape } from './MouseArt';
import { KeyboardArt } from './KeyboardArt';
import { BUTTON_PARTS, DEFAULT_ACTION, EXTRA_NAME, PART_NAME, buttonCount, partsFor, sortParts } from './parts';
import { KEYBOARD_NAMES, layoutFor, matches, signature, signatureName } from './keyboards';
import { MOD_LABEL, bindingOf, locked, noMods, setBinding, setOrbit } from './map';
import { SideNav, SideNavGroup, SideNavItem } from '@/components/ui/side-nav';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { SearchField } from '@/components/ui/search-field';
import { MacroPad, padKeyOfVk, type PadButton } from './MacroPad';

const LIT_MS = 450;
const EXTRAS: Control[] = ['hold-middle', 'gesture-up', 'gesture-down', 'gesture-left', 'gesture-right'];
const isKeyboard = (d: DetectedMouse) => d.confidence < 0.5;
const deviceName = (d: DetectedMouse) => KEYBOARD_NAMES[d.id] ?? d.model;
const controlName = (c: Control) => (c in PART_NAME ? PART_NAME[c as PartId] : EXTRA_NAME[c as keyof typeof EXTRA_NAME]);

/** Raw mouse event → drawing part. Wheel delta > 0 is a notch away from you. */
function partOf(e: RawEvent): PartId | null {
  if (e.kind === 'button') return e.down ? e.button : null;
  if (e.kind === 'wheel') return e.axis === 'vertical' ? (e.delta > 0 ? 'wheel-up' : 'wheel-down') : e.delta > 0 ? 'tilt-right' : 'tilt-left';
  return null;
}

type Target = { type: 'control'; control: Control } | { type: 'orbit'; slot: number } | { type: 'key'; slot: string };

export function App() {
  const [devices, setDevices] = useState<DetectedMouse[] | null>(null);
  const [id, setId] = useState<string | null>(null);
  const [cals, setCals] = useState<Record<string, Calibration>>({});
  const [saved, setSaved] = useState<MouseMap | null>(null);
  const [map, setMap] = useState<MouseMap | null>(null);
  const [status, setStatus] = useState<EngineStatus | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [profile, setProfile] = useState('global');
  const [layer, setLayer] = useState<Mod[]>([]);
  const [target, setTarget] = useState<Target | null>(null);
  const [calibrating, setCalibrating] = useState(false);
  const [seen, setSeen] = useState<Set<PartId>>(new Set());
  const [learning, setLearning] = useState<string | null>(null);
  const [lit, setLit] = useState<Set<string>>(new Set());
  const [shape, setShape] = useState<Shape>('symmetric');
  const [pad, setPad] = useState<Record<string, PadButton> | null>(null);
  const timers = useRef(new Map<string, number>());
  const mods = useRef(new Map<string, Set<string>>());

  const scan = useCallback(async () => {
    const [found, c, m] = await Promise.all([window.orbit.detect(), window.orbit.calibrations(), window.orbit.getMap()]);
    window.orbit.padButtons().then(setPad);
    setDevices(found); setCals(c); setSaved(m.map); setMap((cur) => cur ?? m.map); setStatus(m.status);
    const wanted = /device=([0-9a-f]{4}:[0-9a-f]{4})/.exec(location.hash)?.[1];
    setId((cur) => (cur && found.some((d) => d.id === cur) ? cur : found.find((d) => d.id === wanted)?.id ?? found[0]?.id ?? null));
  }, []);
  useEffect(() => { scan(); }, [scan]);

  const device = devices?.find((d) => d.id === id) ?? null;
  const keyboard = device ? isKeyboard(device) : false;
  const layout = device && keyboard ? layoutFor(device.id) : null;
  const cal = device ? cals[device.id] : undefined;
  const dirty = !!map && !!saved && JSON.stringify(map) !== JSON.stringify(saved);

  const light = useCallback((key: string) => {
    setLit((s) => new Set(s).add(key));
    clearTimeout(timers.current.get(key));
    timers.current.set(key, window.setTimeout(() => setLit((s) => { const n = new Set(s); n.delete(key); return n; }), LIT_MS));
  }, []);

  // Refs so the single input listener always sees the current selection.
  const live = useRef({ id, layout, learning, cal });
  live.current = { id, layout, learning, cal };

  useEffect(() => window.orbit.onInput((e) => {
    const { id: cur, layout: lay, learning: slot, cal: c } = live.current;
    if (e.kind === 'key') {
      const m = mods.current.get(e.device) ?? new Set<string>();
      const name = e.vkey === 0x11 ? 'Ctrl' : e.vkey === 0x10 ? 'Shift' : e.vkey === 0x12 ? 'Alt' : e.vkey === 0x5b || e.vkey === 0x5c ? 'Win' : null;
      if (name) { if (e.down) m.add(name); else m.delete(name); mods.current.set(e.device, m); }
    }
    if (!cur || e.device !== cur) return;
    const part = partOf(e);
    if (part) { light(part); setSeen((s) => (s.has(part) ? s : new Set(s).add(part))); return; }
    if (!lay) return;
    if (e.kind === 'key' && e.down) {
      if (lay.id === 'macro-12') { const k = padKeyOfVk(e.vkey); if (k) light(k); return; }
      for (const k of lay.keys) if (matches(k, e)) light(k.id);
    }
    if (lay.id === 'macro-12') return;
    const sig = signature(e, mods.current.get(e.device) ?? new Set());
    if (!sig) return;
    if (slot) {
      setCals((all) => {
        const keys = { ...(all[cur]?.keys ?? {}), [slot]: sig };
        window.orbit.saveCalibration(cur, { keys });
        return { ...all, [cur]: { ...all[cur], keys, at: new Date().toISOString() } };
      });
      light(slot);
      const order = lay.keys.filter((k) => k.learn).map((k) => k.id);
      setLearning(order[order.indexOf(slot) + 1] ?? null);
      return;
    }
    for (const [k, v] of Object.entries(c?.keys ?? {})) if (v === sig) light(k);
  }), [light]);

  const save = useCallback(async () => {
    if (!map) return;
    const r = await window.orbit.saveMap(map);
    setErrors(r.errors); setStatus(r.status);
    if (!r.errors.length) setSaved(map);
  }, [map]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.ctrlKey && e.key.toLowerCase() === 's') { e.preventDefault(); save(); } };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [save]);

  const selectDevice = (d: DetectedMouse) => { setId(d.id); setCalibrating(false); setLearning(null); setTarget(null); };

  /* ── mouse drawing data ── */
  const parts = useMemo(() => (device && !keyboard ? partsFor(device, cal, calibrating, seen) : []), [device, keyboard, cal, calibrating, seen]);
  const states = useMemo(() => {
    const s: Partial<Record<PartId, PartState>> = {};
    for (const p of parts) s[p] = calibrating ? (seen.has(p) ? 'confirmed' : 'unconfirmed') : 'idle';
    return s;
  }, [parts, calibrating, seen]);
  const labels = useMemo(() => {
    const l = {} as Record<PartId, { title: string; sub: string }>;
    for (const p of Object.keys(PART_NAME) as PartId[]) {
      let sub = DEFAULT_ACTION[p];
      if (calibrating) sub = seen.has(p) ? 'Found' : 'Press it, if you have it';
      else if (map) {
        const b = bindingOf(map, profile, p, layer);
        if (b.action) sub = b.inherited ? `${b.action.name} · all apps` : b.action.name;
        else if (layer.length) sub = '—';
      }
      l[p] = { title: layer.length && !calibrating ? `${layer.map((m) => MOD_LABEL[m]).join('+')} + ${PART_NAME[p]}` : PART_NAME[p], sub };
    }
    return l;
  }, [calibrating, seen, map, profile, layer]);

  const app = map?.apps.find((a) => a.id === profile) ?? null;
  const global = map?.apps.find((a) => a.id === 'global') ?? null;
  const lib = useMemo(() => new Map((map?.library ?? []).map((a) => [a.id, a])), [map]);

  const pick = (actionId: string | null) => {
    if (!map || !target) return;
    if (target.type === 'control') setMap(setBinding(map, profile, target.control, noMods(target.control) ? [] : layer, actionId));
    if (target.type === 'orbit' && app) {
      const base = app.orbit.length ? [...app.orbit] : [...(global?.orbit ?? [])];
      if (actionId) base[target.slot] = actionId; else base.splice(target.slot, 1);
      setMap(setOrbit(map, profile, base.filter(Boolean).slice(0, 6)));
    }
  };

  return (
    <div className="app">
      <SideNav label="Devices and profiles" storageKey="orbit-mouse:nav" className="nav"
        brand={<div className="brand"><span className="logo" aria-hidden /><div><b>orbit-mouse</b><small>{status ? (status.running ? 'Engine on' : status.conflict ? 'Studio drives the mouse' : 'Engine off') : '…'}</small></div></div>}
        brandIcon={<span className="logo" aria-hidden />}
        footer={<button className="ghost" onClick={scan}>Rescan devices</button>}>
        <SideNavGroup label="Devices">
          {devices?.map((d) => (
            <SideNavItem key={d.id} href="#" active={d.id === id} meta={isKeyboard(d) ? 'keys' : 'mouse'} onClick={(e) => { e.preventDefault(); selectDevice(d); }}>{deviceName(d)}</SideNavItem>
          ))}
        </SideNavGroup>
        {map && !keyboard && (
          <SideNavGroup label="Profiles">
            {map.apps.map((a) => (
              <SideNavItem key={a.id} href="#" active={a.id === profile} meta={a.bindings.length || undefined} onClick={(e) => { e.preventDefault(); setProfile(a.id); setTarget(null); }}>{a.name}</SideNavItem>
            ))}
            <li>
              <AddProfile onAdd={(name, exe) => {
                const pid = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'app';
                const uid = map.apps.some((a) => a.id === pid) ? `${pid}-${map.apps.length}` : pid;
                setMap({ ...map, apps: [...map.apps, { id: uid, name, exes: [exe], orbit: [], bindings: [] }] });
                setProfile(uid);
              }} />
            </li>
          </SideNavGroup>
        )}
      </SideNav>

      <main className="stage">
        {device && !keyboard && map && (
          <>
            <header className="stage-head">
              <div>
                <h1>{app?.name ?? device.model}</h1>
                <p>{device.vendor} {device.model} · {cal?.parts ? buttonCount(cal.parts) : device.likelyButtons} buttons</p>
              </div>
              <div className="head-controls">
                <SegmentedControl aria-label="Modifier layer" size="sm" value={layer[0] ?? 'none'}
                  options={[{ value: 'none', label: 'Click' }, { value: 'ctrl', label: 'Ctrl' }, { value: 'shift', label: 'Shift' }, { value: 'alt', label: 'Alt' }]}
                  onChange={(v) => { setLayer(v === 'none' ? [] : [v as Mod]); setTarget(null); }} />
                <SegmentedControl aria-label="Shape" size="sm" value={shape}
                  options={[{ value: 'symmetric', label: 'Symmetric' }, { value: 'ergonomic', label: 'Ergonomic' }]} onChange={setShape} />
              </div>
            </header>
            <div className="art-wrap">
              <MouseArt shape={shape} parts={parts} states={states} labels={labels} lit={lit as ReadonlySet<PartId>}
                selected={target?.type === 'control' && (parts as string[]).includes(target.control) ? (target.control as PartId) : null}
                onSelect={(p) => setTarget(p ? { type: 'control', control: p } : null)} />
            </div>
            {!calibrating && (
              <div className="extras" role="group" aria-label="Holds and gestures">
                {EXTRAS.map((c) => {
                  const b = bindingOf(map, profile, c, []);
                  const on = target?.type === 'control' && target.control === c;
                  return (
                    <button key={c} className={`chip ${on ? 'on' : ''}`} disabled={layer.length > 0} onClick={() => setTarget(on ? null : { type: 'control', control: c })}>
                      <b>{EXTRA_NAME[c as keyof typeof EXTRA_NAME]}</b>
                      <span>{b.action ? b.action.name : '—'}</span>
                    </button>
                  );
                })}
              </div>
            )}
            <footer className="hint">{calibrating ? 'Press every button and roll the wheel both ways. Anything you skip is left out.' : 'Press any mouse button: it lights up here. Click a control to change what it does.'}</footer>
          </>
        )}

        {device && keyboard && layout?.id === 'macro-12' && (
          <>
            <header className="stage-head">
              <div>
                <h1>Macro pad</h1>
                <p>{device.vendor} · 12 keys (F13–F24) and two knobs · keys set in 7Panel Studio</p>
              </div>
            </header>
            <div className="art-wrap"><MacroPad buttons={pad} lit={lit} selected={target?.type === 'key' ? target.slot : null} onSelect={(k) => setTarget(k ? { type: 'key', slot: k } : null)} /></div>
            <footer className="hint">{pad ? 'Press a key on the pad: it lights up here.' : '7Panel Studio config not found: keys show their codes only.'}</footer>
          </>
        )}

        {device && keyboard && layout && layout.id !== 'macro-12' && (
          <>
            <header className="stage-head">
              <div>
                <h1>{deviceName(device)}</h1>
                <p>{device.vendor} · {layout.name}{layout.keys.some((k) => k.learn) ? ` · ${Object.keys(cal?.keys ?? {}).length}/${layout.keys.filter((k) => k.learn).length} programmable keys learned` : ''}</p>
              </div>
              {layout.keys.some((k) => k.learn) && (
                learning
                  ? <button className="ghost" onClick={() => setLearning(null)}>Stop learning</button>
                  : <button className="primary" onClick={() => { setTarget(null); setLearning(layout.keys.find((k) => k.learn)!.id); }}>Learn programmable keys</button>
              )}
            </header>
            <div className="art-wrap kb-wrap">
              <KeyboardArt layout={layout} lit={lit} learned={cal?.keys ?? {}} learning={learning}
                labelOf={(s) => (cal?.keys?.[s] ? signatureName(cal.keys[s]) : undefined)}
                selected={target?.type === 'key' ? target.slot : null}
                onSelect={(s) => setTarget(s ? { type: 'key', slot: s } : null)} />
            </div>
            <footer className="hint">{learning ? `Press ${learning} on the keyboard. If nothing lights up, that key sends nothing without its vendor software.` : 'Type anything: the key lights up on its own keyboard, not on the others.'}</footer>
          </>
        )}

        {!device && <div className="empty big">{devices ? 'Plug in a mouse and rescan.' : 'Looking for your devices…'}</div>}

        {(dirty || errors.length > 0) && (
          <div className="savebar" role="status">
            {errors.length ? <span className="err">{errors[0]}{errors.length > 1 ? ` (+${errors.length - 1})` : ''}</span> : <span>Unsaved changes</span>}
            <button className="ghost" onClick={() => { setMap(saved); setErrors([]); }}>Discard</button>
            <button className="primary" onClick={save}>Save · Ctrl+S</button>
          </div>
        )}
      </main>

      <aside className="inspector">
        {device && !keyboard && calibrating && (
          <section>
            <h2>Calibrate</h2>
            <p className="muted">The mouse says it has {device.declaredButtons ?? '?'} buttons. We count what you press.</p>
            <ul className="checklist">
              {parts.map((p) => <li key={p} className={seen.has(p) ? 'ok' : ''}><span className="tick" aria-hidden>{seen.has(p) ? '✓' : ''}</span>{PART_NAME[p]}</li>)}
            </ul>
            <div className="row">
              <button className="primary" disabled={!seen.size} onClick={async () => { setCals(await window.orbit.saveCalibration(device.id, { parts: sortParts(seen) })); setCalibrating(false); }}>Save · {buttonCount(seen)} buttons</button>
              <button className="ghost" onClick={() => setCalibrating(false)}>Cancel</button>
            </div>
          </section>
        )}

        {device && !keyboard && !calibrating && map && target?.type === 'control' && (
          <ControlPanel map={map} control={target.control} layer={noMods(target.control) ? [] : layer} profileId={profile}
            onPick={pick} onTest={(a) => window.orbit.testAction(a)} />
        )}

        {device && !keyboard && !calibrating && map && target?.type === 'orbit' && (
          <section>
            <h2>Orbit slot {target.slot + 1}</h2>
            <p className="muted">Hold the wheel still, aim, release.</p>
            <ActionPicker library={map.library} current={(app?.orbit.length ? app.orbit : global?.orbit ?? [])[target.slot] ?? null} onPick={pick} exclude={['orbit']} />
            <button className="ghost wide" onClick={() => setTarget(null)}>Done</button>
          </section>
        )}

        {device && !keyboard && !calibrating && map && !target && app && (
          <>
            <section>
              <h2>Orbit</h2>
              <p className="muted">{app.orbit.length || app.id === 'global' ? 'Hold the wheel still and these open around the cursor.' : 'Uses the All apps orbit. Pick a slot to give this app its own.'}</p>
              <ol className="slots">
                {Array.from({ length: 6 }, (_, i) => {
                  const list = app.orbit.length ? app.orbit : global?.orbit ?? [];
                  const a = list[i] ? lib.get(list[i]) : undefined;
                  return <li key={i}><button className={`slot ${a ? '' : 'empty'}`} onClick={() => setTarget({ type: 'orbit', slot: Math.min(i, list.length) })}><span>{i + 1}</span>{a?.name ?? 'Add action'}</button></li>;
                })}
              </ol>
            </section>
            <EnginePanel map={map} status={status} onChange={setMap} />
            <section>
              <h2>Device</h2>
              <dl className="facts">
                <dt>Buttons</dt><dd>{cal?.parts ? `${buttonCount(cal.parts)} confirmed` : `${device.likelyButtons} likely`}</dd>
                <dt>Declares</dt><dd>{device.declaredButtons ?? '—'}</dd>
                <dt>VID:PID</dt><dd className="mono">{device.id}</dd>
              </dl>
              <button className="ghost wide" onClick={() => { setSeen(new Set()); setTarget(null); setCalibrating(true); }}>{cal?.parts ? 'Calibrate again' : 'Calibrate · press each button'}</button>
            </section>
          </>
        )}

        {device && keyboard && layout?.id === 'macro-12' && (
          <section>
            <h2>{target?.type === 'key' ? target.slot.toUpperCase() : 'Macro pad'}</h2>
            {target?.type === 'key' ? (() => {
              const a = pad?.[`key_${target.slot}`];
              return a ? (
                <dl className="facts">
                  <dt>Does</dt><dd>{a.type?.replace(/_/g, ' ') ?? '—'}</dd>
                  <dt>Label</dt><dd>{a.label || '—'}</dd>
                  <dt>Target</dt><dd className="mono break">{a.path?.replace(/"/g, '') || '—'}</dd>
                </dl>
              ) : <p className="muted">Nothing set on this key in 7Panel Studio.</p>;
            })() : <p className="muted">7Panel Studio drives this pad: it sends F13–F24 and 7Panel plays or opens what each key is set to. Edit keys there; they show up here.</p>}
          </section>
        )}

        {device && keyboard && layout && layout.id !== 'macro-12' && (
          <section>
            <h2>{target?.type === 'key' ? target.slot : 'Programmable keys'}</h2>
            {target?.type === 'key' ? (
              <>
                <p className="muted">{cal?.keys?.[target.slot] ? `Sends ${signatureName(cal.keys[target.slot])}.` : 'Not learned yet.'}</p>
                <div className="row">
                  <button className="primary" onClick={() => setLearning(target.slot)}>Learn again</button>
                  {cal?.keys?.[target.slot] && <button className="ghost" onClick={async () => { const keys = { ...cal.keys }; delete keys[target.slot]; setCals(await window.orbit.saveCalibration(device.id, { keys })); }}>Forget</button>}
                </div>
              </>
            ) : (
              <>
                <p className="muted">Keys with no fixed code (macro keys, M1–M5) are learned: press each one and we record what it sends.</p>
                <ul className="checklist">
                  {layout.keys.filter((k) => k.learn).map((k) => (
                    <li key={k.id} className={cal?.keys?.[k.id] ? 'ok' : ''}>
                      <span className="tick" aria-hidden>{cal?.keys?.[k.id] ? '✓' : ''}</span>{k.id}<span className="right muted">{cal?.keys?.[k.id] ? signatureName(cal.keys[k.id]) : ''}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
        )}
      </aside>
    </div>
  );
}

function ControlPanel(p: { map: MouseMap; control: Control; layer: Mod[]; profileId: string; onPick(id: string | null): void; onTest(id: string): void }) {
  const b = bindingOf(p.map, p.profileId, p.control, p.layer);
  const title = (p.layer.length ? p.layer.map((m) => MOD_LABEL[m]).join('+') + ' + ' : '') + controlName(p.control);
  if (locked(p.control, p.layer)) {
    return <section><h2>{title}</h2><p className="muted">Left and right click stay as they are. Pick a modifier layer (Ctrl, Shift, Alt) above the mouse to give them a second job.</p></section>;
  }
  return (
    <section>
      <h2>{title}</h2>
      <p className="muted">{b.action ? (b.inherited ? `${b.action.name}, from All apps.` : b.action.name) : p.control in DEFAULT_ACTION && !p.layer.length ? `Default: ${DEFAULT_ACTION[p.control as PartId]}` : 'Does nothing yet.'}</p>
      <div className="row tight">
        {b.action && b.action.kind !== 'orbit' && <button className="ghost" onClick={() => p.onTest(b.action!.id)}>Test</button>}
        {b.action && !b.inherited && <button className="ghost" onClick={() => p.onPick(null)}>Clear</button>}
      </div>
      <ActionPicker library={p.map.library} current={b.inherited ? null : b.action?.id ?? null} onPick={p.onPick} exclude={BUTTON_PARTS.includes(p.control as PartId) || p.control === 'hold-middle' ? [] : ['orbit']} />
    </section>
  );
}

function ActionPicker(p: { library: Action[]; current: string | null; onPick(id: string): void; exclude?: string[] }) {
  const [q, setQ] = useState('');
  const groups = useMemo(() => {
    const ql = q.trim().toLowerCase();
    const g = new Map<string, Action[]>();
    for (const a of p.library) {
      if (p.exclude?.includes(a.id)) continue;
      if (ql && !`${a.name} ${a.group ?? ''}`.toLowerCase().includes(ql)) continue;
      const k = a.group ?? 'Other';
      g.set(k, [...(g.get(k) ?? []), a]);
    }
    return [...g];
  }, [p.library, p.exclude, q]);
  return (
    <div className="picker">
      <SearchField value={q} onChange={setQ} delay={0} placeholder="Search actions" aria-label="Search actions" />
      <div className="picker-list">
        {groups.map(([g, as]) => (
          <div key={g}>
            <div className="picker-group">{g}</div>
            {as.map((a) => (
              <button key={a.id} className={`pick ${p.current === a.id ? 'on' : ''}`} onClick={() => p.onPick(a.id)}>
                {a.name}<span className="mono kind">{a.kind === 'keys' ? a.value : a.kind}</span>
              </button>
            ))}
          </div>
        ))}
        {!groups.length && <p className="muted small">Nothing matches.</p>}
      </div>
    </div>
  );
}

function EnginePanel(p: { map: MouseMap; status: EngineStatus | null; onChange(m: MouseMap): void }) {
  const s = p.status;
  const set = (patch: Partial<MouseMap['settings']>) => p.onChange({ ...p.map, settings: { ...p.map.settings, ...patch } });
  return (
    <section>
      <h2>Engine</h2>
      <label className="toggle">
        <input type="checkbox" checked={p.map.settings.enabled} onChange={(e) => set({ enabled: e.target.checked })} />
        <span>Run my mappings</span>
      </label>
      <ul className="status">
        <li className={s?.ahk ? 'ok' : 'bad'}>AutoHotkey v2 {s?.ahk ? 'found' : 'missing'}</li>
        <li className={s?.sharex ? 'ok' : 'bad'}>ShareX {s?.sharex ? 'found' : 'missing'}</li>
        {s?.conflict && <li className="bad">{s.conflict}</li>}
      </ul>
    </section>
  );
}

function AddProfile(p: { onAdd(name: string, exe: string): void }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [exe, setExe] = useState('');
  if (!open) return <button className="ghost add" onClick={() => setOpen(true)}>+ Add app</button>;
  const ok = !!name.trim() && /\.exe$/i.test(exe.trim());
  return (
    <form className="add-form" onSubmit={(e) => { e.preventDefault(); if (ok) { p.onAdd(name.trim(), exe.trim()); setOpen(false); setName(''); setExe(''); } }}>
      <input className="search" placeholder="Name (Blender)" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
      <input className="search" placeholder="Program (blender.exe)" value={exe} onChange={(e) => setExe(e.target.value)} />
      <div className="row tight"><button className="primary" disabled={!ok}>Add</button><button type="button" className="ghost" onClick={() => setOpen(false)}>Cancel</button></div>
    </form>
  );
}
