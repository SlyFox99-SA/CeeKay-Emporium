import { useState } from 'react';
import { ArrowLeft, User, Phone, CheckCircle2, Pencil, Calendar, Sparkles } from 'lucide-react';

const TIME_SLOTS = ['12:00 – 13:00', '14:00 – 15:00', '16:00 – 17:00', '18:00 – 19:00', '20:00 – 21:00'];

function getTomorrowIso() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().split('T')[0];
}

export default function CheckoutForm({ cart, total, customer, setCustomer, onBack, onSubmit, isPlacing, isSignedIn = false }) {
  const hasSavedName = Boolean(customer.name && customer.name.trim());
  const hasSavedPhone = Boolean(customer.phone && customer.phone.trim().length >= 9);
  const [editingContact, setEditingContact] = useState(false);

  const scheduleMode = customer.scheduleMode || 'asap';
  const scheduledDate = customer.scheduledDate || getTomorrowIso();
  const scheduledSlot = customer.scheduledSlot || '14:00 – 15:00';
  const eventLabel = customer.eventLabel || '';

  const showCompactCard = isSignedIn && hasSavedName && hasSavedPhone && !editingContact;
  const showNameInput = !isSignedIn || !hasSavedName || editingContact;
  const showPhoneInput = !isSignedIn || !hasSavedPhone || editingContact;

  const setSchedule = (patch) => {
    setCustomer((prev) => ({
      ...prev,
      scheduleMode: prev.scheduleMode || 'asap',
      scheduledDate: prev.scheduledDate || getTomorrowIso(),
      scheduledSlot: prev.scheduledSlot || '14:00 – 15:00',
      eventLabel: prev.eventLabel || '',
      ...patch,
    }));
  };

  const inputStyle = {
    width: '100%',
    boxSizing: 'border-box',
    padding: '11px 12px',
    borderRadius: '12px',
    border: '1px solid var(--ck-border)',
    fontSize: '14px',
    background: 'white',
    color: 'var(--ck-ink)',
  };

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      <div style={{ flex: 1, overflowY: 'auto', padding: '0 20px' }}>
        <button onClick={onBack} style={{ background: 'transparent', border: 'none', color: 'var(--ck-ink-soft)', display: 'flex', alignItems: 'center', gap: '8px', padding: '16px 0', fontWeight: 600, cursor: 'pointer' }}>
          <ArrowLeft size={16} /> Back to cart
        </button>

        <div style={{ background: 'white', borderRadius: '18px', padding: '16px', marginBottom: '14px', border: '1px solid var(--ck-border)' }}>
          <h4 style={{ margin: '0 0 12px', fontSize: '16px', fontWeight: 800 }}>Order Summary</h4>
          {cart.map(item => (
            <div key={item.lineKey || item.id} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px', fontSize: '14px', color: 'var(--ck-ink-soft)' }}>
              <span>{item.qty}x {item.name}</span>
              <span>R {(item.price * item.qty).toFixed(2)}</span>
            </div>
          ))}
        </div>

        <div style={{ background: 'white', borderRadius: '18px', padding: '16px', marginBottom: '14px', border: '1px solid var(--ck-border)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: 800, color: 'var(--ck-ink)', marginBottom: '10px' }}>
            <Calendar size={15} color="var(--ck-brand-deep)" /> When should your food be ready?
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', marginBottom: scheduleMode === 'asap' ? '0' : '12px' }}>
            {[
              { id: 'asap', label: 'ASAP' },
              { id: 'tomorrow', label: 'Tomorrow' },
              { id: 'event', label: 'Event / Date' },
            ].map((opt) => {
              const active = scheduleMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSchedule({ scheduleMode: opt.id })}
                  style={{
                    padding: '10px 8px',
                    borderRadius: '99px',
                    border: active ? '1.5px solid var(--ck-brand-deep)' : '1px solid var(--ck-border)',
                    background: active ? 'var(--ck-brand-deep)' : 'var(--ck-cream)',
                    color: active ? 'white' : 'var(--ck-ink)',
                    fontWeight: 700,
                    fontSize: '12px',
                    cursor: 'pointer',
                  }}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {scheduleMode !== 'asap' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', paddingTop: '4px' }}>
              <div style={{ background: 'var(--ck-cream)', borderRadius: '12px', padding: '10px 12px', fontSize: '12px', color: 'var(--ck-ink-soft)', display: 'flex', alignItems: 'center', gap: '8px', lineHeight: 1.4 }}>
                <Sparkles size={15} color="var(--ck-brand-deep)" style={{ flexShrink: 0 }} />
                <span>Food prepared ahead of time so you can enjoy the music & vibe without waiting.</span>
              </div>

              {scheduleMode === 'event' && (
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: 'var(--ck-ink-soft)', marginBottom: '4px' }}>Event / Chillaz Name (optional)</label>
                  <input
                    type="text"
                    placeholder="e.g. Sunday Chillaz, Get-Together"
                    value={eventLabel}
                    onChange={(e) => setSchedule({ eventLabel: e.target.value })}
                    style={inputStyle}
                  />
                </div>
              )}

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: 'var(--ck-ink-soft)', marginBottom: '4px' }}>
                  {scheduleMode === 'tomorrow' ? 'Tomorrow Date' : 'Event / Pickup Date'}
                </label>
                <input
                  type="date"
                  min={getTomorrowIso()}
                  value={scheduleMode === 'tomorrow' ? getTomorrowIso() : scheduledDate}
                  readOnly={scheduleMode === 'tomorrow'}
                  onChange={(e) => setSchedule({ scheduledDate: e.target.value })}
                  style={{ ...inputStyle, background: scheduleMode === 'tomorrow' ? 'var(--ck-cream)' : 'white' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: 'var(--ck-ink-soft)', marginBottom: '6px' }}>Ready By Time Window</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {TIME_SLOTS.map((slot) => {
                    const selected = scheduledSlot === slot;
                    return (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => setSchedule({ scheduledSlot: slot })}
                        style={{
                          padding: '7px 11px',
                          borderRadius: '99px',
                          border: selected ? '1.5px solid var(--ck-brand-deep)' : '1px solid var(--ck-border)',
                          background: selected ? 'var(--ck-brand-deep)' : 'var(--ck-cream)',
                          color: selected ? 'white' : 'var(--ck-ink)',
                          fontSize: '12px',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        {slot}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        {showCompactCard ? (
          <div style={{ background: 'white', borderRadius: '18px', padding: '16px', marginBottom: '20px', border: '1px solid var(--ck-border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <CheckCircle2 size={20} color="var(--ck-brand-deep)" />
              <div>
                <div style={{ fontWeight: 800, fontSize: '15px', color: 'var(--ck-ink)' }}>{customer.name}</div>
                <div style={{ fontSize: '13px', color: 'var(--ck-ink-soft)' }}>{customer.phone}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setEditingContact(true)}
              style={{ background: 'var(--ck-cream)', border: '1px solid var(--ck-border)', borderRadius: '99px', padding: '6px 12px', fontSize: '12px', fontWeight: 700, color: 'var(--ck-ink)', display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer' }}
            >
              <Pencil size={12} /> Change
            </button>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginBottom: '24px' }}>
            {isSignedIn && hasSavedName && !editingContact && (
              <div style={{ background: 'white', borderRadius: '14px', padding: '12px 16px', border: '1px solid var(--ck-border)', display: 'flex', alignItems: 'center', gap: '10px', fontSize: '14px', fontWeight: 700, color: 'var(--ck-ink)' }}>
                <CheckCircle2 size={18} color="var(--ck-brand-deep)" />
                <span>Ordering as {customer.name}</span>
              </div>
            )}

            {showNameInput && (
              <label className="m-field">
                <span className="m-label" style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: 600, color: 'var(--ck-ink-soft)', marginBottom: '8px' }}><User size={14} /> Your Name</span>
                <input placeholder="e.g. Bongani" value={customer.name} onChange={e => setCustomer({...customer, name: e.target.value})} style={{ ...inputStyle, padding: '14px', fontSize: '15px' }} />
              </label>
            )}

            {showPhoneInput && (
              <label className="m-field">
                <span className="m-label" style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: 600, color: 'var(--ck-ink-soft)', marginBottom: '8px' }}><Phone size={14} /> Phone Number (saved to your profile)</span>
                <input placeholder="082 123 4567" type="tel" value={customer.phone} onChange={e => setCustomer({...customer, phone: e.target.value})} style={{ ...inputStyle, padding: '14px', fontSize: '15px' }} />
              </label>
            )}
          </div>
        )}
      </div>

      <div style={{ padding: '20px', background: 'white', borderTop: '1px solid var(--ck-border)', flexShrink: 0 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', fontSize: '18px', fontWeight: 800 }}>
          <span>Total to pay</span>
          <span>R {total.toFixed(2)}</span>
        </div>

        <button onClick={onSubmit} disabled={isPlacing} style={{ width: '100%', padding: '16px', background: 'var(--ck-brand-deep)', color: 'white', border: 'none', borderRadius: '99px', fontWeight: 800, fontSize: '16px', cursor: 'pointer' }}>
          {isPlacing ? 'Processing...' : scheduleMode === 'asap' ? 'Place Order' : 'Confirm Pre-Order'}
        </button>
      </div>
    </div>
  );
}
