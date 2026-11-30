const STORAGE_KEY = 'ck_order_activity_log_v1';
const MAX_ENTRIES = 150;

export function getActivityLog() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function appendActivityLog({ action, orderNumber, orderId, customerName, detail }) {
  try {
    const entry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      action: String(action || 'Updated'),
      orderNumber: orderNumber || (orderId ? String(orderId).slice(0, 6) : '—'),
      customerName: customerName || 'Walk-in',
      detail: detail || '',
      at: new Date().toISOString(),
    };
    const next = [entry, ...getActivityLog()].slice(0, MAX_ENTRIES);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    return next;
  } catch {
    return getActivityLog();
  }
}

export function clearActivityLog() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
  return [];
}
