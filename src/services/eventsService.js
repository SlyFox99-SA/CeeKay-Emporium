import { supabase, isTableMissing, markTableMissing, isMissingTableError } from '../lib/supabase';

const STORAGE_KEY = 'ceekay-events';

export function getLocalEvents() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalEvents(events) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(events));
    window.dispatchEvent(new Event('ceekay_events_updated'));
  } catch {
    /* ignore storage quota issues */
  }
}

export async function fetchStoreEvents(storeId) {
  const local = getLocalEvents();
  if (!isTableMissing('store_events')) {
    try {
      let query = supabase.from('store_events').select('*').order('event_date', { ascending: true });
      if (storeId) query = query.eq('store_id', storeId);
      const { data, error } = await query;
      if (error && isMissingTableError(error)) {
        markTableMissing('store_events');
      } else if (!error && Array.isArray(data) && data.length > 0) {
        saveLocalEvents(data);
        return data;
      }
    } catch {
      /* fallback to local calendar */
    }
  }
  return storeId ? local.filter((ev) => !ev.store_id || ev.store_id === storeId) : local;
}

export async function addStoreEvent(eventInput) {
  const nextItem = {
    id: crypto?.randomUUID ? crypto.randomUUID() : String(Date.now()),
    title: (eventInput.title || '').trim(),
    event_date: eventInput.event_date,
    is_all_day: eventInput.is_all_day !== false,
    note: (eventInput.note || '').trim(),
    store_id: eventInput.store_id || null,
  };

  const current = getLocalEvents();
  const updated = [...current, nextItem].sort((a, b) => (a.event_date || '').localeCompare(b.event_date || ''));
  saveLocalEvents(updated);

  if (!isTableMissing('store_events')) {
    try {
      const { error } = await supabase.from('store_events').insert([nextItem]);
      if (error && isMissingTableError(error)) markTableMissing('store_events');
    } catch {
      /* local storage already saved */
    }
  }

  return updated;
}

export async function removeStoreEvent(id) {
  const updated = getLocalEvents().filter((ev) => ev.id !== id);
  saveLocalEvents(updated);

  if (!isTableMissing('store_events')) {
    try {
      const { error } = await supabase.from('store_events').delete().eq('id', id);
      if (error && isMissingTableError(error)) markTableMissing('store_events');
    } catch {
      /* local storage already updated */
    }
  }

  return updated;
}

export function findEventForDate(events, isoDate, storeId) {
  if (!isoDate || !Array.isArray(events)) return null;
  return (
    events.find(
      (ev) =>
        ev.event_date === isoDate &&
        (!storeId || !ev.store_id || ev.store_id === storeId)
    ) || null
  );
}
