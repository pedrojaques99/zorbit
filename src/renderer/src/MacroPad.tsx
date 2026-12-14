// The 12-key macro pad as 7Panel Studio draws it: chassis, the two knobs and a 4×3 grid of
// KeyTiles, with each key's label and emoji read from 7Panel's own keyboard_config.json.
// Same pieces, same config: what you set in 7Panel shows up here.
import { KeyTile } from './sevenpanel/KeyTile';
import { AppKnob } from './sevenpanel/AppKnob';

/** 7Panel's key order (KEYS_H): F13–F24, four per row. */
export const PAD_KEYS = ['f13', 'f14', 'f15', 'f16', 'f17', 'f18', 'f19', 'f20', 'f21', 'f22', 'f23', 'f24'] as const;
export const padKeyOfVk = (vk: number) => (vk >= 0x7c && vk <= 0x87 ? PAD_KEYS[vk - 0x7c] : null);

export interface PadButton { type?: string; label?: string; emoji?: string | null; path?: string | null }

export function MacroPad(props: {
  buttons: Record<string, PadButton> | null;
  lit: ReadonlySet<string>;
  selected: string | null;
  onSelect(k: string | null): void;
}) {
  return (
    <div className="chassis" onClick={() => props.onSelect(null)}>
      <div className="chassis-knobs">
        <AppKnob label="MASTER GAIN" size={96} />
        <AppKnob label="SYSTEM SCRL" size={96} />
      </div>
      <div className="pad-grid">
        {PAD_KEYS.map((k) => {
          const a = props.buttons?.[`key_${k}`] ?? {};
          const emoji = a.emoji || '';
          const label = a.label || (a.path ? a.path.replace(/"/g, '').split(/[\\/]/).pop()?.replace(/\.[^.]+$/, '') : '') || 'Empty';
          const emojiOnly = !!emoji && !a.label && !a.path;
          return (
            <KeyTile key={k} selected={props.selected === k} active={props.lit.has(k)} accent="#52debb" pressDepth={6} ledPosition="tr"
              className="aspect-square cursor-pointer select-none"
              style={{ width: 'var(--key-size)', padding: 8 }}
              onClick={(e) => { e.stopPropagation(); props.onSelect(props.selected === k ? null : k); }}>
              {emoji && <span style={{ fontSize: emojiOnly ? 28 : 18, lineHeight: 1, marginBottom: emojiOnly ? 0 : 2 }}>{emoji}</span>}
              {!emojiOnly && <span className="pad-name">{k.toUpperCase()}</span>}
              {!emojiOnly && <span className="pad-label">{label}</span>}
            </KeyTile>
          );
        })}
      </div>
    </div>
  );
}
