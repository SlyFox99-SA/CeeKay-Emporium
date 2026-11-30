import { useState } from 'react';
import { ArrowLeft, User, Phone, CheckCircle2, Pencil, Calendar, Sparkles, Clock } from 'lucide-react';
import { useStore } from '../../../context/StoreContext';

const TIME_SLOTS = ['12:00 – 13:00', '14:00 – 15:00', '16:00 – 17:00', '18:00 – 19:00', '20:00 – 21:00'];

function getTomorrowIso() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().split('T')[0];
}

function toMinutes(hhmm) {
  if (!hhmm || !hhmm.includes(':')) return null;
  const [h, m] = hhmm.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  return h * 60 + m;
}

function parseStoreWindow(hoursLabel) {
  const fallback = { openMin: 8 * 60, closeMin: 20 * 60, openStr: '08:00', closeStr: '20:00', label: hoursLabel || '08:00 – 20:00' };
  if (!hoursLabel) return fallback;

  const match = hoursLabel.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*[-–to]+\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i);
  if (!match) return { ...fallback, label: hoursLabel };

  let openH = Number(match[1]);
  const openM = Number(match[2] || 0);
  const openMeridiem = (match[3] || match[6] || '').toLowerCase();

  let closeH = Number(match[4]);
  const closeM = Number(match[5] || 0);
  const closeMeridiem = (match[6] || match[3] || '').toLowerCase();

  if (openMeridiem === 'pm' && openH < 12) openH += 12;
  if (openMeridiem === 'am' && openH === 12) openH = 0;
  if (closeMeridiem === 'pm' && closeH < 12) closeH += 12;
  if (closeMeridiem === 'am' && closeH === 12) closeH = 0;

  const openMin = openH * 60 + openM;
  const closeMin = closeH * 60 + closeM;
  if (closeMin <= openMin) return { ...fallback, label: hoursLabel };

  const fmt = (mins) => `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;
  return {
    openMin,
    closeMin,
    openStr: fmt(openMin),
    closeStr: fmt(closeMin),
    label: hoursLabel,
  };
}

export default function CheckoutForm({ cart, total, customer, setCustomer, onBack, onSubmit, isPlacing, isSignedIn = false }) {
  const { store } = useStore();
  const hasSavedName = Boolean(customer.name && customer.name.trim());
  const hasSavedPhone = Boolean(customer.phone && customer.phone.trim().length >= 9);
  const [editingContact, setEditingContact] = useState(false);

  const scheduleMode = customer.scheduleMode || 'asap';
  const scheduledDate = customer.scheduledDate || getTomorrowIso();
  const timeMode = customer.timeMode || 'slot'; // 'slot' | 'custom'
  const scheduledSlot = customer.scheduledSlot || '14:00 – 15:00';
  const customTime = customer.customTime || '14:30';
  const eventLabel = customer.eventLabel || '';

  const storeWindow = parseStoreWindow(store?.hours_label);
  const isStoreClosed = store?.status === 'closed';

  const customMins = toMinutes(customTime);
  const isCustomOutsideHours =
    timeMode === 'custom' &&
    (customMins === null || customMins < storeWindow.openMin || customMins > storeWindow.closeMin);

  const isSubmitDisabled = isPlacing || (scheduleMode === 'asap' && isStoreClosed) || isCustomOutsideHours;

  const showCompactCard = isSignedIn && hasSavedName && hasSavedPhone && !editingContact;
  const showNameInput = !isSignedIn || !hasSavedName || editingContact;
  const showPhoneInput = !isSignedIn || !hasSavedPhone || editingContact;

  const setSchedule = (patch) => {
    setCustomer((prev) => ({
      ...prev,
      scheduleMode: prev.scheduleMode || 'asap',
      scheduledDate: prev.scheduledDate || getTomorrowIso(),
      timeMode: prev.timeMode || 'slot',
      scheduledSlot: prev.scheduledSlot || '14:00 – 15:00',
      customTime: prev.customTime || '14:30',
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
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '10px', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: 800, color: 'var(--ck-ink)' }}>
              <Calendar size={15} color="var(--ck-brand-deep)" /> When should your food be ready?
            </div>
            <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--ck-ink-soft)', background: 'var(--ck-cream)', padding: '3px 8px', borderRadius: '99px' }}>
              Hours: {storeWindow.label}
            </span>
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

          {scheduleMode === 'asap' && isStoreClosed && (
            <div style={{ marginTop: '10px', background: 'rgba(229, 57, 53, 0.08)', color: '#c62828', borderRadius: '12px', padding: '10px 12px', fontSize: '12px', fontWeight: 700 }}>
              Store is currently marked closed ({storeWindow.label}). Choose Tomorrow or Event / Date to pre-order.
            </div>
          )}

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
                <label style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '12px', fontWeight: 700, color: 'var(--ck-ink-soft)', marginBottom: '6px' }}>
                  <Clock size={13} /> Collection Time ({storeWindow.openStr} – {storeWindow.closeStr})
                </label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {TIME_SLOTS.map((slot) => {
                    const selected = timeMode === 'slot' && scheduledSlot === slot;
                    return (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => setSchedule({ timeMode: 'slot', scheduledSlot: slot })}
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
                  <button
                    type="button"
                    onClick={() => setSchedule({ timeMode: 'custom' })}
                    style={{
                      padding: '7px 11px',
                      borderRadius: '99px',
                      border: timeMode === 'custom' ? '1.5px solid var(--ck-brand-deep)' : '1px solid var(--ck-border)',
                      background: timeMode === 'custom' ? 'var(--ck-brand-deep)' : 'var(--ck-cream)',
                      color: timeMode === 'custom' ? 'white' : 'var(--ck-ink)',
                      fontSize: '12px',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    Custom Time
                  </button>
                </div>

                {timeMode === 'custom' && (
                  <div style={{ marginTop: '8px' }}>
                    <input
                      type="time"
                      min={storeWindow.openStr}
                      max={storeWindow.closeStr}
                      value={customTime}
                      onChange={(e) => setSchedule({ customTime: e.target.value })}
                      style={inputStyle}
                    />
                    {isCustomOutsideHours && (
                      <div style={{ marginTop: '6px', fontSize: '12px', fontWeight: 700, color: '#c62828' }}>
                        Pick a time between {storeWindow.openStr} and {storeWindow.closeStr}.
                      </div>
                    )}
                  </div>
                )}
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

        <button
          onClick={onSubmit}
          disabled={isSubmitDisabled}
          style={{
            width: '100%',
            padding: '16px',
            background: isSubmitDisabled ? '#94a3b8' : 'var(--ck-brand-deep)',
            color: 'white',
            border: 'none',
            borderRadius: '99px',
            fontWeight: 800,
            fontSize: '16px',
            cursor: isSubmitDisabled ? 'not-allowed' : 'pointer',
          }}
        >
          {isPlacing ? 'Processing...' : scheduleMode === 'asap' ? 'Place Order' : 'Confirm Pre-Order'}
        </button>
      </div>
    </div>
  );
}
