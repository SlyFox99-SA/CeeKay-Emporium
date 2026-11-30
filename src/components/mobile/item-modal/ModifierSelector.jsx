import { Minus, Plus, Sparkles } from 'lucide-react';

const VIBE_CUES = [
  'Rich & Melty',
  'Heavy Crunch',
  'Classic Boost',
  'Extra Hearty',
  'Flavor Punch',
];

function getVibeCue(mod, index) {
  if (mod.is_popular) return 'Crowd Pick';
  const name = (mod.name || '').toLowerCase();
  if (name.includes('cheese')) return 'Melty Pull';
  if (name.includes('egg')) return 'Savory Layer';
  if (name.includes('russian') || name.includes('patty') || name.includes('vienna')) return 'Hearty Bite';
  if (name.includes('chip')) return 'Golden Crunch';
  if (name.includes('achaar') || name.includes('sauce') || name.includes('chili')) return 'Bold Kick';
  return VIBE_CUES[index % VIBE_CUES.length];
}

export default function ModifierSelector({ extras, selectedMods, onUpdate, itemSeed = 0 }) {
  if (!extras || extras.length === 0) return null;

  const orderedExtras = itemSeed % 2 === 1 && extras.length > 3
    ? [...extras.slice(1, 2), extras[0], ...extras.slice(2)]
    : extras;

  const featuredExtra = orderedExtras.find(e => e.is_popular) || orderedExtras[itemSeed % orderedExtras.length];

  return (
    <div style={{ marginBottom: '24px' }}>
      {featuredExtra && (
        <div style={{ background: '#FFF4E5', borderLeft: '4px solid var(--ck-warm)', padding: '12px 14px', borderRadius: '10px', marginBottom: '16px', display: 'flex', gap: '8px', alignItems: 'center' }}>
          <Sparkles size={18} color="var(--ck-brand-deep)" style={{ flexShrink: 0 }} />
          <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--ck-charcoal)' }}>
            Dial up your build with <strong>{featuredExtra.name}</strong> — pairs naturally with this order.
          </span>
        </div>
      )}
      <div style={{ fontSize: '13px', fontWeight: 800, color: 'var(--ck-ink)', marginBottom: '12px', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
        Shape Your Build
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {orderedExtras.map((mod, idx) => {
          const selected = selectedMods.find(m => m.id === mod.id);
          const currentQty = selected ? selected.qty : 0;
          const cue = getVibeCue(mod, idx + itemSeed);

          return (
            <div
              key={mod.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '12px 16px',
                borderRadius: '14px',
                border: `1px solid ${currentQty > 0 ? 'var(--ck-brand-deep)' : 'var(--ck-border)'}`,
                background: currentQty > 0 ? 'var(--ck-cream)' : 'white',
                transition: 'border-color 0.2s ease, background 0.2s ease',
              }}
            >
              <div>
                <div style={{ fontWeight: 700, color: 'var(--ck-ink)', fontSize: '14px' }}>{mod.name}</div>
                <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--ck-ink-soft)', marginTop: '2px' }}>
                  {currentQty > 0 ? `Added x${currentQty}` : cue}
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: '96px', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  onClick={() => onUpdate(mod, 'remove')}
                  style={{
                    background: 'white',
                    border: '1px solid var(--ck-border)',
                    width: '28px',
                    height: '28px',
                    borderRadius: '50%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: currentQty > 0 ? 1 : 0,
                    pointerEvents: currentQty > 0 ? 'auto' : 'none',
                    cursor: 'pointer',
                  }}
                >
                  <Minus size={14} />
                </button>

                <span style={{ fontWeight: 800, width: '16px', textAlign: 'center', opacity: currentQty > 0 ? 1 : 0 }}>
                  {currentQty}
                </span>

                <button
                  type="button"
                  onClick={() => onUpdate(mod, 'add')}
                  disabled={currentQty >= 2}
                  style={{
                    background: currentQty >= 2 ? 'var(--ck-border)' : 'var(--ck-brand-deep)',
                    border: 'none',
                    width: '28px',
                    height: '28px',
                    borderRadius: '50%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'white',
                    cursor: currentQty >= 2 ? 'default' : 'pointer',
                  }}
                >
                  <Plus size={14} />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
