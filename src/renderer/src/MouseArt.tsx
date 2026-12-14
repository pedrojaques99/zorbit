// The user's mouse, drawn from what we know about it (buttons, wheel, shape), with a label and a
// leader line per control. Parametric on purpose: it works for any mouse without a photo, and the
// optional photo (later) only swaps the body, never the anchors' meaning.
import type { PartId } from '../../shared/types';

export type Shape = 'symmetric' | 'ergonomic';
export type PartState = 'idle' | 'confirmed' | 'unconfirmed';

export interface Label { title: string; sub: string }

// The mouse is drawn in a 240×360 box and scaled up: it is the subject, the labels orbit it.
const S = 1.5, W = 800, H = 572, OX = (W - 240 * S) / 2, OY = 16;

const BODY: Record<Shape, string> = {
  symmetric: 'M120 20 C175 20 195 70 195 150 C195 250 175 340 120 340 C65 340 45 250 45 150 C45 70 65 20 120 20 Z',
  ergonomic: 'M122 20 C172 20 193 72 193 152 C193 252 170 340 118 340 C74 340 44 306 34 246 C30 220 40 204 43 184 C46 118 66 20 122 20 Z',
};

type Geo = { el: 'path' | 'rect' | 'poly'; d?: string; r?: [number, number, number, number, number]; pts?: string; anchor: [number, number]; side: 'l' | 'r' };

function geometry(shape: Shape): Record<PartId, Geo> {
  const sx = shape === 'ergonomic' ? 32 : 37; // side buttons sit on the thumb edge
  return {
    left: { el: 'path', d: 'M112 24 C74 27 49 70 46 146 Q78 154 112 152 Z', anchor: [76, 92], side: 'l' },
    right: { el: 'path', d: 'M128 24 C166 27 191 70 194 146 Q162 154 128 152 Z', anchor: [164, 92], side: 'r' },
    middle: { el: 'rect', r: [110, 52, 20, 48, 10], anchor: [120, 76], side: 'r' },
    'wheel-up': { el: 'rect', r: [112, 34, 16, 12, 6], anchor: [120, 40], side: 'l' },
    'wheel-down': { el: 'rect', r: [112, 106, 16, 12, 6], anchor: [120, 112], side: 'r' },
    dpi: { el: 'rect', r: [113, 126, 14, 18, 4], anchor: [120, 135], side: 'r' },
    forward: { el: 'rect', r: [sx, 150, 10, 30, 5], anchor: [sx + 5, 165], side: 'l' },
    back: { el: 'rect', r: [sx, 186, 10, 30, 5], anchor: [sx + 5, 201], side: 'l' },
    'tilt-left': { el: 'poly', pts: '104,70 97,76 104,82', anchor: [100, 76], side: 'l' },
    'tilt-right': { el: 'poly', pts: '136,70 143,76 136,82', anchor: [140, 76], side: 'r' },
  };
}

const BOX_W = 232, BOX_H = 62, GAP = 12;

/** Stacks one column of labels near their anchors' height without overlapping. */
function stack(ys: number[]): number[] {
  const out = ys.map((y) => Math.min(Math.max(y - BOX_H / 2, 8), H - BOX_H - 8));
  for (let i = 1; i < out.length; i++) out[i] = Math.max(out[i], out[i - 1] + BOX_H + GAP);
  for (let i = out.length - 1; i >= 0; i--) {
    const max = i === out.length - 1 ? H - BOX_H - 8 : out[i + 1] - BOX_H - GAP;
    out[i] = Math.min(out[i], max);
  }
  return out;
}

const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

export function MouseArt(props: {
  shape: Shape;
  parts: PartId[];
  states: Partial<Record<PartId, PartState>>;
  labels: Record<PartId, Label>;
  lit: ReadonlySet<PartId>;
  selected: PartId | null;
  onSelect(p: PartId | null): void;
}) {
  const geo = geometry(props.shape);
  const columns = { l: [] as PartId[], r: [] as PartId[] };
  for (const p of props.parts) columns[geo[p].side].push(p);
  const place = new Map<PartId, { x: number; y: number }>();
  for (const side of ['l', 'r'] as const) {
    const ids = columns[side].sort((a, b) => geo[a].anchor[1] - geo[b].anchor[1]);
    const ys = stack(ids.map((p) => geo[p].anchor[1] * S + OY));
    ids.forEach((p, i) => place.set(p, { x: side === 'l' ? 4 : W - 4 - BOX_W, y: ys[i] }));
  }

  return (
    <svg className="art" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Your mouse" onClick={() => props.onSelect(null)}>
      <g transform={`translate(${OX} ${OY}) scale(${S})`}>
        <path className="body" d={BODY[props.shape]} />
        <path className="seam" d="M48 148 Q120 160 192 148 M120 24 L120 50 M120 102 L120 150" />
      </g>

      {props.parts.map((p) => {
        const g = geo[p];
        const box = place.get(p)!;
        const ax = g.anchor[0] * S + OX, ay = g.anchor[1] * S + OY;
        const left = g.side === 'l';
        const edge = left ? box.x + BOX_W : box.x;
        const cy = box.y + BOX_H / 2;
        const elbow = left ? edge + 22 : edge - 22;
        const cls = ['part', props.states[p] ?? 'idle', props.lit.has(p) ? 'lit' : '', props.selected === p ? 'selected' : ''].join(' ');
        const label = props.labels[p];
        const pick = (e: React.SyntheticEvent) => { e.stopPropagation(); props.onSelect(props.selected === p ? null : p); };
        return (
          <g key={p} className={cls} role="button" tabIndex={0} aria-label={`${label.title}: ${label.sub}`} aria-pressed={props.selected === p}
            onClick={pick} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') pick(e); }}>
            <g transform={`translate(${OX} ${OY}) scale(${S})`} className="shape">
              {g.el === 'path' && <path d={g.d} />}
              {g.el === 'rect' && <rect x={g.r![0]} y={g.r![1]} width={g.r![2]} height={g.r![3]} rx={g.r![4]} />}
              {g.el === 'poly' && <polygon points={g.pts} />}
            </g>
            <path className="leader" d={`M${ax} ${ay} L${elbow} ${cy} L${edge} ${cy}`} />
            <circle className="dot" cx={ax} cy={ay} r={3} />
            <g className="label" transform={`translate(${box.x} ${box.y})`}>
              <rect width={BOX_W} height={BOX_H} rx={10} />
              <text x={16} y={26} className="t">{clip(label.title, 22)}</text>
              <text x={16} y={47} className="s">{clip(label.sub, 26)}</text>
            </g>
          </g>
        );
      })}
    </svg>
  );
}
