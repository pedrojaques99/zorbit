import { StrictMode, useEffect, useRef, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { icons, Circle, Check, X } from 'lucide-react';
import { OrbitMenu, type OrbitAction } from '@/components/ui/orbit-menu';
import type { OrbitOpen } from '../../shared/types';
import './orbit.css';

// The overlay is born with the centre button under the cursor. The arc opens by itself: holding
// the wheel already was the "press", so asking for a second click would be one step too many.
// It opens and aims through the component's public keyboard API; the component is not edited.

const pascal = (s: string) => s.replace(/(^|-)(\w)/g, (_m, _a, c: string) => c.toUpperCase());
const icon = (name: string): ReactNode => {
  const I = icons[pascal(name) as keyof typeof icons] ?? Circle;
  return <I aria-hidden="true" className="size-5" />;
};

// Must match src/main/orbit.ts.
const CX = 160, CY = 170, BUTTON = 52;

function Orbit() {
  const [open, setOpen] = useState<OrbitOpen | null>(null);
  const [gen, setGen] = useState(0);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const fired = useRef(false);
  const root = useRef<HTMLDivElement>(null);
  const bridge = window.orbitOverlay;

  useEffect(() => bridge.onOpen((p) => { fired.current = false; setResult(null); setOpen(p); setGen((g) => g + 1); }), [bridge]);
  useEffect(() => bridge.onResult((r) => { setResult(r); window.setTimeout(() => bridge.close(), r.ok ? 500 : 2400); }), [bridge]);
  useEffect(() => bridge.onAim((i) => {
    const el = root.current;
    if (!el) return;
    if (i === null) {
      el.querySelector<HTMLButtonElement>('button[aria-haspopup="menu"]')?.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true }));
      return;
    }
    el.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')[i]?.focus({ preventScroll: true });
  }), [bridge]);

  useEffect(() => {
    if (!gen) return;
    const id = requestAnimationFrame(() => {
      const b = root.current?.querySelector<HTMLButtonElement>('button[aria-haspopup="menu"]');
      b?.focus();
      b?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    });
    return () => cancelAnimationFrame(id);
  }, [gen]);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') bridge.close(); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [bridge]);

  if (!open) return null;
  const actions: OrbitAction[] = open.actions.map((a) => ({ id: a.id, label: a.name, icon: icon(a.icon ?? 'circle') }));

  return (
    <div ref={root} className="relative h-full w-full">
      <div className="absolute" style={{ left: CX - BUTTON / 2, top: CY - BUTTON / 2 }}>
        <OrbitMenu
          key={gen}
          actions={actions}
          label={open.profile}
          onAction={(id) => { fired.current = true; bridge.run(id); }}
          // Closed with nothing chosen (Esc, click outside, centre): the window goes away. The
          // component closes the arc BEFORE calling onAction in the same tick, hence the wait.
          onOpenChange={(yes) => { if (!yes) window.setTimeout(() => { if (!fired.current) bridge.close(); }, 0); }}
          icon={<Circle aria-hidden="true" className="size-5" />}
        />
      </div>
      <div aria-live="polite" className="absolute left-1/2 flex max-w-[280px] -translate-x-1/2 items-center gap-1.5 truncate whitespace-nowrap rounded-full border border-border bg-background px-2.5 py-1 text-[11px] text-foreground/70"
        style={{ top: CY + BUTTON / 2 + 10 }}>
        {result ? (result.ok
          ? <><Check aria-hidden="true" className="size-3.5 text-[var(--brand)]" /> {result.text}</>
          : <><X aria-hidden="true" className="size-3.5 text-destructive" /> {result.text}</>)
          : open.profile}
      </div>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<StrictMode><Orbit /></StrictMode>);
