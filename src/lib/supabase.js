import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!url || !key) {
  console.warn(
    '[CeeKay] Supabase credentials missing. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env.local'
  );
}

export const supabase = createClient(url || 'http://localhost', key || 'noop', {
  realtime: { params: { eventsPerSecond: 5 } },
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true
  }
});

const missingTables = new Set();

export function isTableMissing(table) {
  return Boolean(table && missingTables.has(table));
}

export function markTableMissing(table) {
  if (table) missingTables.add(table);
}

export function isMissingTableError(err) {
  if (!err) return false;
  const code = String(err.code || '').toUpperCase();
  const status = Number(err.status || 0);
  const msg = String(err.message || '').toLowerCase();
  return (
    status === 404 ||
    code === 'PGRST205' ||
    code === '42P01' ||
    msg.includes('could not find the table') ||
    msg.includes('relation') && msg.includes('does not exist')
  );
}

/* Anonymous device identity - used to retrieve a customer's own orders
   without requiring them to sign up. */
const DEVICE_KEY = 'ceekay-device-id';

export function getDeviceId() {
  try {
    let id = localStorage.getItem(DEVICE_KEY);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(DEVICE_KEY, id);
    }
    return id;
  } catch {
    return 'unknown-device';
  }
}
