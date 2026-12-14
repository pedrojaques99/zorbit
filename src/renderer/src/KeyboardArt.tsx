// Keyboard drawing with the 7Panel Studio keycap (KeyTile): raised gradient cap, deep shadow,
// LED in the corner, pressed = sinks. Ported as CSS so one look serves the mouse and the keys.
import { useLayoutEffect, useRef, useState } from 'react';
import type { KeyboardLayout } from './keyboards';

export function KeyboardArt(props: {
  layout: KeyboardLayout;
  lit: ReadonlySet<string>;
  learned: Record<string, string | undefined>;
  learning: string | null;
  labelOf(slot: string): string | undefined;
  selected: string | null;
  onSelect(id: string | null): void;
}) {
  const { layout } = props;
  const big = layout.width < 8; // macro pads get big caps
  const U = big ? 96 : 40;
  const w = layout.width * U, h = layout.height * U;
  // Fit the drawing to the stage: scale down (never up), keep the keys' real proportions.
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => setScale(Math.min(1, el.clientWidth / w, (el.clientHeight || h) / h));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [w, h]);
  return (
    <div ref={box} className="kb-fit">
    <div style={{ width: w * scale, height: h * scale }}>
    <div className={`kb ${big ? 'kb-big' : ''}`} style={{ width: w, height: h, transform: `scale(${scale})`, transformOrigin: 'top left' }} onClick={() => props.onSelect(null)}>
      {layout.keys.map((k) => {
        const learned = k.learn ? props.learned[k.id] : undefined;
        const cls = ['cap', props.lit.has(k.id) ? 'lit' : '', k.learn ? 'learnable' : '', k.learn && !learned ? 'unlearned' : '',
          props.learning === k.id ? 'learning' : '', props.selected === k.id ? 'selected' : ''].join(' ');
        const sub = k.learn ? (props.learning === k.id ? 'Press it' : props.labelOf(k.id)) : undefined;
        return (
          <button key={k.id} className={cls} aria-pressed={props.selected === k.id}
            style={{ left: k.x * U, top: k.y * U, width: (k.w ?? 1) * U - 6, height: (k.h ?? 1) * U - 6 }}
            onClick={(e) => { e.stopPropagation(); if (k.learn) props.onSelect(props.selected === k.id ? null : k.id); }}
            tabIndex={k.learn ? 0 : -1}>
            <span className="led" aria-hidden />
            <span className="cap-label">{k.label}</span>
            {sub && <span className="cap-sub">{sub}</span>}
          </button>
        );
      })}
    </div>
    </div>
    </div>
  );
}
