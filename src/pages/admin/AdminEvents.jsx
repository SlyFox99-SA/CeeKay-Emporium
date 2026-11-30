import { useEffect, useState } from 'react';
import { Calendar, Plus, Trash2, Sparkles } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { addStoreEvent, fetchStoreEvents, removeStoreEvent } from '../../services/eventsService';

function getTodayIso() {
  return new Date().toISOString().split('T')[0];
}

export default function AdminEvents() {
  const { store } = useStore();
  const [events, setEvents] = useState([]);
  const [title, setTitle] = useState('');
  const [eventDate, setEventDate] = useState(getTodayIso());
  const [isAllDay, setIsAllDay] = useState(true);
  const [note, setNote] = useState('');

  useEffect(() => {
    fetchStoreEvents(store?.id).then(setEvents);
  }, [store?.id]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!title.trim() || !eventDate) return;
    const next = await addStoreEvent({
      title,
      event_date: eventDate,
      is_all_day: isAllDay,
      note,
      store_id: store?.id || null,
    });
    setEvents(next);
    setTitle('');
    setNote('');
    setIsAllDay(true);
  };

  const handleDelete = async (id) => {
    const next = await removeStoreEvent(id);
    setEvents(next);
  };

  const cardStyle = {
    background: 'white',
    borderRadius: '18px',
    padding: '20px',
    border: '1px solid var(--ck-border)',
    boxShadow: '0 4px 14px rgba(0,0,0,0.03)',
  };

  const fieldStyle = {
    width: '100%',
    boxSizing: 'border-box',
    padding: '11px 12px',
    borderRadius: '12px',
    border: '1px solid var(--ck-border)',
    fontSize: '14px',
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div>
        <h2 style={{ margin: 0, fontFamily: 'var(--ck-font-serif)', fontSize: '26px', color: 'var(--ck-ink)' }}>
          Event Calendar & Chillaz Updater
        </h2>
        <p style={{ margin: '6px 0 0', fontSize: '14px', color: 'var(--ck-ink-soft)' }}>
          Add event dates so customers picking that date get asked if they are ordering for the event. All-day events won&apos;t force an awkward pickup time slot.
        </p>
      </div>

      <form onSubmit={handleCreate} style={{ ...cardStyle, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px', alignItems: 'end' }}>
        <div>
          <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: 'var(--ck-ink-soft)', marginBottom: '6px' }}>Event Name</label>
          <input
            type="text"
            placeholder="e.g. Sunday Chillaz"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            style={fieldStyle}
          />
        </div>

        <div>
          <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: 'var(--ck-ink-soft)', marginBottom: '6px' }}>Event Date</label>
          <input
            type="date"
            value={eventDate}
            onChange={(e) => setEventDate(e.target.value)}
            style={fieldStyle}
          />
        </div>

        <div>
          <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: 'var(--ck-ink-soft)', marginBottom: '6px' }}>Vibe / Note (optional)</label>
          <input
            type="text"
            placeholder="e.g. All-day music & chillaz"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            style={fieldStyle}
          />
        </div>

        <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: 700, color: 'var(--ck-ink)', cursor: 'pointer', paddingBottom: '10px' }}>
          <input type="checkbox" checked={isAllDay} onChange={(e) => setIsAllDay(e.target.checked)} />
          All-day event (no forced slot)
        </label>

        <button
          type="submit"
          style={{ padding: '12px 18px', background: 'var(--ck-brand-deep)', color: 'white', border: 'none', borderRadius: '12px', fontWeight: 800, fontSize: '14px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', cursor: 'pointer' }}
        >
          <Plus size={16} /> Add Event
        </button>
      </form>

      <div style={cardStyle}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 800, fontSize: '15px', marginBottom: '14px' }}>
          <Calendar size={17} color="var(--ck-brand-deep)" /> Scheduled Events ({events.length})
        </div>

        {events.length === 0 ? (
          <p style={{ margin: 0, fontSize: '14px', color: 'var(--ck-ink-soft)' }}>
            No event dates scheduled yet. Everyday checkout stays clean and simple for general walk-ins and normal pre-orders.
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {events.map((ev) => (
              <div key={ev.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', padding: '12px 14px', borderRadius: '14px', background: 'var(--ck-cream)', border: '1px solid var(--ck-border)' }}>
                <div>
                  <div style={{ fontWeight: 800, fontSize: '15px', color: 'var(--ck-ink)', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <span>{ev.title}</span>
                    <span style={{ fontSize: '11px', fontWeight: 800, background: 'white', color: 'var(--ck-brand-deep)', padding: '2px 8px', borderRadius: '99px', border: '1px solid var(--ck-border)' }}>
                      {ev.event_date}
                    </span>
                    {ev.is_all_day && (
                      <span style={{ fontSize: '11px', fontWeight: 800, background: 'var(--ck-brand-deep)', color: 'white', padding: '2px 8px', borderRadius: '99px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <Sparkles size={11} /> All-Day
                      </span>
                    )}
                  </div>
                  {ev.note && <div style={{ fontSize: '12px', color: 'var(--ck-ink-soft)', marginTop: '4px' }}>{ev.note}</div>}
                </div>

                <button
                  type="button"
                  onClick={() => handleDelete(ev.id)}
                  aria-label="Delete event"
                  style={{ background: 'white', border: '1px solid var(--ck-border)', color: 'var(--ck-achaar-red)', borderRadius: '10px', padding: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
