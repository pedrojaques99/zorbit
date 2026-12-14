import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Calibration, DetectedMouse, PartId } from '../../shared/types';
import { MouseArt, type PartState, type Shape } from './MouseArt';
import { BUTTON_PARTS, DEFAULT_ACTION, PART_NAME, buttonCount, partsFor, sortParts } from './parts';

const LIT_MS = 450;

export function App() {
  const [mice, setMice] = useState<DetectedMouse[] | null>(null);
  const [id, setId] = useState<string | null>(null);
  const [cals, setCals] = useState<Record<string, Calibration>>({});
  const [calibrating, setCalibrating] = useState(false);
  const [seen, setSeen] = useState<Set<PartId>>(new Set());
  const [lit, setLit] = useState<Set<PartId>>(new Set());
  const [selected, setSelected] = useState<PartId | null>(null);
  const [shape, setShape] = useState<Shape>('symmetric');
  const timers = useRef(new Map<PartId, number>());

  const scan = useCallback(async () => {
    const [found, c] = await Promise.all([window.orbit.detect(), window.orbit.calibrations()]);
    setMice(found);
    setCals(c);
    setId((cur) => (cur && found.some((m) => m.id === cur) ? cur : found[0]?.id ?? null));
  }, []);
  useEffect(() => { scan(); }, [scan]);

  // Live input: buttons light up while the window has focus, like holding the mouse up to a mirror.
  useEffect(() => {
    const on = () => window.orbit.listen(true);
    const off = () => window.orbit.listen(false);
    if (document.hasFocus()) on();
    window.addEventListener('focus', on);
    window.addEventListener('blur', off);
    const stop = window.orbit.onInput(({ part }) => {
      setLit((s) => new Set(s).add(part));
      clearTimeout(timers.current.get(part));
      timers.current.set(part, window.setTimeout(() => setLit((s) => { const n = new Set(s); n.delete(part); return n; }), LIT_MS));
      setSeen((s) => (s.has(part) ? s : new Set(s).add(part)));
    });
    return () => { stop(); off(); window.removeEventListener('focus', on); window.removeEventListener('blur', off); };
  }, []);

  const mouse = mice?.find((m) => m.id === id) ?? null;
  const cal = mouse ? cals[mouse.id] : undefined;
  const parts = useMemo(() => (mouse ? partsFor(mouse, cal, calibrating, seen) : []), [mouse, cal, calibrating, seen]);

  const states = useMemo(() => {
    const s: Partial<Record<PartId, PartState>> = {};
    for (const p of parts) s[p] = calibrating ? (seen.has(p) ? 'confirmed' : 'unconfirmed') : cal?.parts.includes(p) ? 'confirmed' : 'idle';
    return s;
  }, [parts, calibrating, seen, cal]);

  const labels = useMemo(() => {
    const l = {} as Record<PartId, { title: string; sub: string }>;
    for (const p of Object.keys(PART_NAME) as PartId[]) {
      l[p] = { title: PART_NAME[p], sub: calibrating ? (seen.has(p) ? 'Found' : 'Press it, if you have it') : DEFAULT_ACTION[p] };
    }
    return l;
  }, [calibrating, seen]);

  const startCalibration = () => { setSeen(new Set()); setSelected(null); setCalibrating(true); };
  const saveCalibration = async () => {
    if (!mouse) return;
    setCals(await window.orbit.saveCalibration(mouse.id, sortParts(seen)));
    setCalibrating(false);
  };

  const confirmed = cal ? buttonCount(cal.parts) : null;

  return (
    <div className="app">
      <aside className="devices">
        <header className="brand">
          <span className="logo" aria-hidden />
          <div><b>orbit-mouse</b><small>{mice ? `${mice.length} pointing device${mice.length === 1 ? '' : 's'}` : 'Looking…'}</small></div>
        </header>
        <div className="section-title">Devices <button className="ghost" onClick={scan}>Rescan</button></div>
        <ul>
          {mice?.map((m, i) => (
            <li key={m.id}>
              <button className={`device ${m.id === id ? 'on' : ''}`} onClick={() => { setId(m.id); setCalibrating(false); setSelected(null); }}>
                <span className="name">{m.model}</span>
                <span className="meta">{m.vendor} · {m.id}</span>
                <span className="tags">
                  {i === 0 && m.confidence > 0.6 && <em className="tag brand">Your mouse</em>}
                  {m.confidence < 0.5 && <em className="tag">{m.sharesKeyboard ? 'Keyboard' : 'Unlikely'}</em>}
                  {cals[m.id] && <em className="tag">Calibrated</em>}
                </span>
              </button>
            </li>
          ))}
        </ul>
        {mice && !mice.length && <p className="empty">No mouse found. Detection runs on Windows for now.</p>}
      </aside>

      <main className="stage">
        {mouse ? (
          <>
            <header className="stage-head">
              <div>
                <h1>{mouse.model}</h1>
                <p>{mouse.vendor} · {mouse.connection === 'bluetooth' ? 'Bluetooth' : 'USB'} · {confirmed ?? mouse.likelyButtons} buttons{confirmed === null && mouse.declaredButtons !== mouse.likelyButtons ? ` (declares ${mouse.declaredButtons})` : ''}</p>
              </div>
              <div className="seg" role="radiogroup" aria-label="Shape">
                {(['symmetric', 'ergonomic'] as const).map((s) => (
                  <button key={s} role="radio" aria-checked={shape === s} className={shape === s ? 'on' : ''} onClick={() => setShape(s)}>{s === 'symmetric' ? 'Symmetric' : 'Ergonomic'}</button>
                ))}
              </div>
            </header>
            <div className="art-wrap">
              <MouseArt shape={shape} parts={parts} states={states} labels={labels} lit={lit} selected={selected} onSelect={setSelected} />
            </div>
            <footer className="hint">{calibrating ? 'Press every button and roll the wheel both ways. Anything you skip is left out.' : 'Press any mouse button: it lights up here.'}</footer>
          </>
        ) : (
          <div className="empty big">{mice ? 'Plug in a mouse and rescan.' : 'Looking for your mouse…'}</div>
        )}
      </main>

      <aside className="inspector">
        {mouse && calibrating && (
          <section>
            <h2>Calibrate</h2>
            <p className="muted">The mouse says it has {mouse.declaredButtons ?? '?'} buttons. Cheap firmwares round up, so we count what you press.</p>
            <ul className="checklist">
              {parts.map((p) => (
                <li key={p} className={seen.has(p) ? 'ok' : ''}><span className="tick" aria-hidden>{seen.has(p) ? '✓' : ''}</span>{PART_NAME[p]}</li>
              ))}
            </ul>
            <div className="row">
              <button className="primary" disabled={!seen.size} onClick={saveCalibration}>Save · {buttonCount(seen)} buttons</button>
              <button className="ghost" onClick={() => setCalibrating(false)}>Cancel</button>
            </div>
          </section>
        )}

        {mouse && !calibrating && selected && (
          <section>
            <h2>{PART_NAME[selected]}</h2>
            <p className="muted">Default: {DEFAULT_ACTION[selected]}</p>
            <dl className="facts">
              <dt>Status</dt><dd>{cal?.parts.includes(selected) ? 'Confirmed' : cal ? 'Not pressed in calibration' : 'Guessed'}</dd>
              <dt>Kind</dt><dd>{BUTTON_PARTS.includes(selected) ? 'Button' : 'Axis'}</dd>
            </dl>
            <p className="muted small">Per-app actions for this control arrive with the mapping engine.</p>
          </section>
        )}

        {mouse && !calibrating && !selected && (
          <section>
            <h2>Device</h2>
            <dl className="facts">
              <dt>Buttons</dt><dd>{confirmed !== null ? `${confirmed} confirmed` : `${mouse.likelyButtons} likely`}</dd>
              <dt>Declares</dt><dd>{mouse.declaredButtons ?? '—'}</dd>
              <dt>Side scroll</dt><dd>{mouse.hasHorizontalWheel ? 'Yes' : 'No'}</dd>
              <dt>VID:PID</dt><dd className="mono">{mouse.id}</dd>
              <dt>Collections</dt><dd>{mouse.collections}</dd>
              <dt>Detected by</dt><dd>{mouse.why.join(', ') || '—'}</dd>
            </dl>
            <button className="primary wide" onClick={startCalibration}>{cal ? 'Calibrate again' : 'Calibrate · press each button'}</button>
          </section>
        )}
      </aside>
    </div>
  );
}
