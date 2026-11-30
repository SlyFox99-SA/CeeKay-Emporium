import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, User, Phone, CheckCircle2, Pencil, Calendar, Sparkles, Clock, Flame, Wallet, ShieldCheck } from 'lucide-react';
import { useStore } from '../../../context/StoreContext';
import { fetchStoreEvents, findEventForDate } from '../../../services/eventsService';

const TIME_SLOTS = ['12:00 – 13:00', '14:00 – 15:00', '16:00 – 17:00', '18:00 – 19:00', '20:00 – 21:00'];

function getTomorrowIso() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().split('T')[0];
}

function getDayOffsetIso(daysAhead) {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  return d.toISOString().split('T')[0];
}

function estimatePrepMinutes(cart = []) {
  const totalQty = cart.reduce((sum, item) => sum + Math.max(1, Number(item.qty || 1)), 0);
  if (totalQty <= 1) return 20;
  return 20 + (totalQty - 1) * 5;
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
  const [events, setEvents] = useState([]);
  const [editingContact, setEditingContact] = useState(false);
  const dateInputRef = useRef(null);

  useEffect(() => {
    let active = true;
    const load = () => fetchStoreEvents(store?.id).then((list) => { if (active) setEvents(list); });
    load();
    window.addEventListener('ceekay_events_updated', load);
    return () => {
      active = false;
      window.removeEventListener('ceekay_events_updated', load);
    };
  }, [store?.id]);

  const hasSavedName = Boolean(customer.name && customer.name.trim());
  const hasSavedPhone = Boolean(customer.phone && customer.phone.trim().length >= 9);

  const scheduleMode = customer.scheduleMode || 'asap'; // 'asap' | 'tomorrow' | 'date'
  const paymentMethod = customer.paymentMethod || 'eft'; // 'eft' | 'cash_regular'
  const eftRef = customer.eftRef || '';
  const trustedRegularConfirmed = Boolean(customer.trustedRegularConfirmed);

  const scheduledDate = customer.scheduledDate || getTomorrowIso();
  const activeDate = scheduleMode === 'tomorrow' ? getTomorrowIso() : scheduledDate;
  const matchedEvent = scheduleMode !== 'asap' ? findEventForDate(events, activeDate, store?.id) : null;

  const forEventChoice = customer.forEventChoice; // true | false | undefined
  const isForEvent = Boolean(matchedEvent && forEventChoice === true);
  const isAllDayEvent = Boolean(isForEvent && matchedEvent?.is_all_day);

  const wantsTimeSlot = Boolean(customer.wantsTimeSlot);
  const timeMode = customer.timeMode || 'slot'; // 'slot' | 'custom'
  const scheduledSlot = customer.scheduledSlot || '14:00 – 15:00';
  const customTime = customer.customTime || '14:30';

  const storeWindow = parseStoreWindow(store?.hours_label);
  const isStoreClosed = store?.status === 'closed';
  const estPrepMins = estimatePrepMinutes(cart);

  const showTimePicker =
    scheduleMode !== 'asap' &&
    !isAllDayEvent &&
    (!matchedEvent || forEventChoice === false || wantsTimeSlot);

  const customMins = toMinutes(customTime);
  const isCustomOutsideHours =
    showTimePicker &&
    timeMode === 'custom' &&
    (customMins === null || customMins < storeWindow.openMin || customMins > storeWindow.closeMin);

  const isPaymentValid =
    paymentMethod === 'eft'
      ? eftRef.trim().length >= 3
      : trustedRegularConfirmed;

  const isSubmitDisabled =
    isPlacing ||
    (scheduleMode === 'asap' && isStoreClosed) ||
    isCustomOutsideHours ||
    !isPaymentValid;

  const showCompactCard = isSignedIn && hasSavedName && hasSavedPhone && !editingContact;
  const showNameInput = !isSignedIn || !hasSavedName || editingContact;
  const showPhoneInput = !isSignedIn || !hasSavedPhone || editingContact;

  const setSchedule = (patch) => {
    setCustomer((prev) => ({
      ...prev,
      scheduleMode: prev.scheduleMode || 'asap',
      paymentMethod: prev.paymentMethod || 'eft',
      eftRef: prev.eftRef || '',
      trustedRegularConfirmed: Boolean(prev.trustedRegularConfirmed),
      scheduledDate: prev.scheduledDate || getTomorrowIso(),
      timeMode: prev.timeMode || 'slot',
      scheduledSlot: prev.scheduledSlot || '14:00 – 15:00',
      customTime: prev.customTime || '14:30',
      ...patch,
    }));
  };

  const handleDateChange = (nextDate) => {
    if (!nextDate) return;
    const ev = findEventForDate(events, nextDate, store?.id);
    setSchedule({
      scheduleMode: 'date',
      scheduledDate: nextDate,
      matchedEventTitle: ev ? ev.title : null,
      matchedEventAllDay: ev ? Boolean(ev.is_all_day) : false,
      forEventChoice: ev ? undefined : false,
      wantsTimeSlot: !ev,
    });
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
              <Calendar size={15} color="var(--ck-brand-deep)" /> When are you ordering for?
            </div>
            <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--ck-ink-soft)', background: 'var(--ck-cream)', padding: '3px 8px', borderRadius: '99px' }}>
              Hours: {storeWindow.label}
            </span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', marginBottom: scheduleMode === 'asap' ? '10px' : '12px' }}>
            {[
              { id: 'asap', label: 'ASAP' },
              { id: 'tomorrow', label: 'Tomorrow' },
              { id: 'date', label: 'Pick Date' },
            ].map((opt) => {
              const active = scheduleMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    if (opt.id === 'asap') {
                      setSchedule({ scheduleMode: 'asap', matchedEventTitle: null, forEventChoice: false });
                    } else if (opt.id === 'tomorrow') {
                      const tDate = getTomorrowIso();
                      const ev = findEventForDate(events, tDate, store?.id);
                      setSchedule({
                        scheduleMode: 'tomorrow',
                        scheduledDate: tDate,
                        matchedEventTitle: ev ? ev.title : null,
                        matchedEventAllDay: ev ? Boolean(ev.is_all_day) : false,
                        forEventChoice: ev ? undefined : false,
                        wantsTimeSlot: !ev,
                      });
                    } else {
                      handleDateChange(scheduledDate);
                      setTimeout(() => {
                        if (dateInputRef.current) {
                          dateInputRef.current.focus();
                          dateInputRef.current.showPicker?.();
                        }
                      }, 40);
                    }
                  }}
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

          {scheduleMode === 'asap' && (
            <div style={{ background: 'var(--ck-cream)', borderRadius: '12px', padding: '10px 12px', border: '1px solid var(--ck-border)', display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
              <Flame size={15} color="var(--ck-brand-deep)" style={{ flexShrink: 0, marginTop: '2px' }} />
              <div style={{ fontSize: '12px', color: 'var(--ck-ink)', lineHeight: 1.4 }}>
                <strong>Freshly cooked (~{estPrepMins} mins):</strong> 1 kota takes around 20 mins on the grill and scales with bigger orders &amp; rush load.
              </div>
            </div>
          )}

          {scheduleMode === 'asap' && isStoreClosed && (
            <div style={{ marginTop: '10px', background: 'rgba(229, 57, 53, 0.08)', color: '#c62828', borderRadius: '12px', padding: '10px 12px', fontSize: '12px', fontWeight: 700 }}>
              Store is currently marked closed ({storeWindow.label}). Choose Tomorrow or Pick Date to pre-order.
            </div>
          )}

          {scheduleMode !== 'asap' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', paddingTop: '4px' }}>
              {scheduleMode === 'date' && (
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                    <label htmlFor="ck-pick-date" style={{ fontSize: '12px', fontWeight: 700, color: 'var(--ck-ink)' }}>
                      Picked Date: <span style={{ color: 'var(--ck-brand-deep)', fontWeight: 800 }}>{scheduledDate}</span>
                    </label>
                  </div>
                  <div style={{ display: 'flex', gap: '6px', marginBottom: '8px', flexWrap: 'wrap' }}>
                    {[1, 2, 3, 7].map((offset) => {
                      const iso = getDayOffsetIso(offset);
                      const label = offset === 1 ? 'Tomorrow' : offset === 7 ? '+1 Week' : `+${offset} Days`;
                      const isPicked = scheduledDate === iso;
                      return (
                        <button
                          key={iso}
                          type="button"
                          onClick={() => handleDateChange(iso)}
                          style={{
                            padding: '5px 10px',
                            borderRadius: '99px',
                            border: isPicked ? '1.5px solid var(--ck-brand-deep)' : '1px solid var(--ck-border)',
                            background: isPicked ? 'var(--ck-brand-deep)' : 'var(--ck-cream)',
                            color: isPicked ? 'white' : 'var(--ck-ink)',
                            fontSize: '11px',
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                  <input
                    id="ck-pick-date"
                    ref={dateInputRef}
                    type="date"
                    min={getTomorrowIso()}
                    value={scheduledDate}
                    onChange={(e) => handleDateChange(e.target.value)}
                    style={inputStyle}
                  />
                </div>
              )}

              {matchedEvent && (
                <div style={{ background: 'var(--ck-cream)', borderRadius: '14px', padding: '12px', border: '1px solid var(--ck-border)' }}>
                  <div style={{ fontSize: '12px', fontWeight: 800, color: 'var(--ck-brand-deep)', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Sparkles size={14} /> {matchedEvent.title} ({activeDate})
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--ck-ink-soft)', marginBottom: '10px' }}>
                    Are you ordering for this event?
                  </div>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button
                      type="button"
                      onClick={() =>
                        setSchedule({
                          forEventChoice: true,
                          matchedEventTitle: matchedEvent.title,
                          matchedEventAllDay: Boolean(matchedEvent.is_all_day),
                          wantsTimeSlot: false,
                        })
                      }
                      style={{
                        flex: 1,
                        padding: '8px 10px',
                        borderRadius: '99px',
                        border: forEventChoice === true ? '1.5px solid var(--ck-brand-deep)' : '1px solid var(--ck-border)',
                        background: forEventChoice === true ? 'var(--ck-brand-deep)' : 'white',
                        color: forEventChoice === true ? 'white' : 'var(--ck-ink)',
                        fontSize: '12px',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      Yes, for event
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setSchedule({
                          forEventChoice: false,
                          matchedEventTitle: null,
                          matchedEventAllDay: false,
                          wantsTimeSlot: true,
                        })
                      }
                      style={{
                        flex: 1,
                        padding: '8px 10px',
                        borderRadius: '99px',
                        border: forEventChoice === false ? '1.5px solid var(--ck-brand-deep)' : '1px solid var(--ck-border)',
                        background: forEventChoice === false ? 'var(--ck-brand-deep)' : 'white',
                        color: forEventChoice === false ? 'white' : 'var(--ck-ink)',
                        fontSize: '12px',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      No, regular order
                    </button>
                  </div>
                </div>
              )}

              {isForEvent && matchedEvent?.is_all_day && !wantsTimeSlot && (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', background: 'var(--ck-cream)', borderRadius: '12px', padding: '10px 12px', fontSize: '12px', color: 'var(--ck-ink-soft)' }}>
                  <span>All-day event: no fixed pickup slot required.</span>
                  <button
                    type="button"
                    onClick={() => setSchedule({ wantsTimeSlot: true })}
                    style={{ background: 'transparent', border: 'none', color: 'var(--ck-brand-deep)', fontWeight: 800, fontSize: '12px', cursor: 'pointer', whiteSpace: 'nowrap' }}
                  >
                    + Set time
                  </button>
                </div>
              )}

              {showTimePicker && (
                <div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '12px', fontWeight: 700, color: 'var(--ck-ink-soft)', marginBottom: '6px' }}>
                    <Clock size={13} /> Ready By ({storeWindow.openStr} – {storeWindow.closeStr})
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
              )}
            </div>
          )}
        </div>

        <div style={{ background: 'white', borderRadius: '18px', padding: '16px', marginBottom: '14px', border: '1px solid var(--ck-border)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: 800, color: 'var(--ck-ink)', marginBottom: '10px' }}>
            <Wallet size={15} color="var(--ck-brand-deep)" /> Payment (No Unpaid No-Show Cooking)
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginBottom: '10px' }}>
            <button
              type="button"
              onClick={() => setSchedule({ paymentMethod: 'eft' })}
              style={{
                padding: '10px 10px',
                borderRadius: '12px',
                border: paymentMethod === 'eft' ? '1.5px solid var(--ck-brand-deep)' : '1px solid var(--ck-border)',
                background: paymentMethod === 'eft' ? 'var(--ck-brand-deep)' : 'var(--ck-cream)',
                color: paymentMethod === 'eft' ? 'white' : 'var(--ck-ink)',
                fontWeight: 800,
                fontSize: '12px',
                cursor: 'pointer',
              }}
            >
              EFT Transfer
            </button>
            <button
              type="button"
              onClick={() => setSchedule({ paymentMethod: 'cash_regular' })}
              style={{
                padding: '10px 10px',
                borderRadius: '12px',
                border: paymentMethod === 'cash_regular' ? '1.5px solid var(--ck-brand-deep)' : '1px solid var(--ck-border)',
                background: paymentMethod === 'cash_regular' ? 'var(--ck-brand-deep)' : 'var(--ck-cream)',
                color: paymentMethod === 'cash_regular' ? 'white' : 'var(--ck-ink)',
                fontWeight: 800,
                fontSize: '12px',
                cursor: 'pointer',
              }}
            >
              Cash (Regulars)
            </button>
          </div>

          {paymentMethod === 'eft' ? (
            <div style={{ marginBottom: '10px' }}>
              <label htmlFor="ck-eft-ref" style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: 'var(--ck-ink)', marginBottom: '5px' }}>
                EFT Reference / Proof Note (required)
              </label>
              <input
                id="ck-eft-ref"
                type="text"
                value={eftRef}
                onChange={(e) => setSchedule({ eftRef: e.target.value })}
                placeholder="e.g. EFT-Gift or Capitec ref"
                style={inputStyle}
              />
            </div>
          ) : (
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', fontWeight: 700, color: 'var(--ck-ink)', marginBottom: '10px', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={trustedRegularConfirmed}
                onChange={(e) => setSchedule({ trustedRegularConfirmed: e.target.checked })}
              />
              <span>I am a trusted regular (we do not cook unpaid orders for no-shows)</span>
            </label>
          )}

          <div style={{ background: 'var(--ck-cream)', borderRadius: '12px', padding: '10px 12px', border: '1px solid var(--ck-border)', display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
            <ShieldCheck size={15} color="var(--ck-brand-deep)" style={{ flexShrink: 0, marginTop: '2px' }} />
            <div style={{ fontSize: '12px', color: 'var(--ck-ink)', lineHeight: 1.4 }}>
              {paymentMethod === 'eft'
                ? 'EFT orders are queued as Pending EFT until payment is verified so no food is wasted on no-shows.'
                : 'Cash is strictly for trusted regulars — new or unverified orders require EFT first.'}
            </div>
          </div>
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
          {isPlacing
            ? 'Processing...'
            : !isPaymentValid
              ? (paymentMethod === 'eft' ? 'Enter EFT Reference to Order' : 'Confirm Trusted Regular')
              : (scheduleMode === 'asap' ? 'Place Order' : 'Confirm Order')}
        </button>
      </div>
    </div>
  );
}
