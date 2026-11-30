const REGULARS_KEY = 'ck_admin_trusted_regulars_v1';

export function normalizePhone(phone = '') {
  return String(phone || '').replace(/\D+/g, '');
}

export function generateEftReference(customerName = 'CUST', orderCode = '') {
  const cleanName = String(customerName || 'CUST')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '')
    .slice(0, 6) || 'CUST';
  const suffix = String(orderCode || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '')
    .slice(-4) || Math.random().toString(36).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4).padEnd(4, 'X');
  return `CK-${suffix}-${cleanName}`;
}

export function getPromotedRegulars() {
  try {
    const raw = localStorage.getItem(REGULARS_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function isAdminPromotedRegular(phone) {
  const key = normalizePhone(phone);
  if (!key) return false;
  return Boolean(getPromotedRegulars()[key]);
}

export function setAdminPromotedRegular(phone, promoted, meta = {}) {
  const key = normalizePhone(phone);
  if (!key) return getPromotedRegulars();
  const current = getPromotedRegulars();
  if (promoted) {
    current[key] = {
      phone: key,
      name: meta.name || current[key]?.name || 'Regular',
      promotedAt: new Date().toISOString(),
    };
  } else {
    delete current[key];
  }
  try {
    localStorage.setItem(REGULARS_KEY, JSON.stringify(current));
  } catch {
    // ignore storage quota errors
  }
  return { ...current };
}

export function buildCustomerTrustProfiles(orders = []) {
  const promotedMap = getPromotedRegulars();
  const map = new Map();

  for (const order of orders) {
    const rawPhone = order?.customer?.phone || order?.customer_phone || '';
    const phoneKey = normalizePhone(rawPhone);
    const name = order?.customer?.name || order?.customer_name || 'Walk-in';
    const key = phoneKey || `name:${name.toLowerCase()}`;

    if (!map.has(key)) {
      map.set(key, {
        key,
        phone: phoneKey || rawPhone || 'No phone',
        name,
        orderCount: 0,
        completedCount: 0,
        cancelledCount: 0,
        bulkOrderCount: 0,
        totalSpend: 0,
        uniqueDays: new Set(),
        isPromoted: phoneKey ? Boolean(promotedMap[phoneKey]) : false,
      });
    }

    const entry = map.get(key);
    if (name && name !== 'Walk-in') entry.name = name;
    entry.orderCount += 1;
    if (order.status === 'completed') entry.completedCount += 1;
    if (order.status === 'cancelled') entry.cancelledCount += 1;

    const itemQty = Array.isArray(order.items)
      ? order.items.reduce((sum, it) => sum + Math.max(1, Number(it.qty || it.quantity || 1)), 0)
      : 0;
    const spend = Number(order.total || 0);
    entry.totalSpend += spend;

    if (itemQty >= 5 || spend >= 250) {
      entry.bulkOrderCount += 1;
    }

    if (order.createdAt) {
      const day = String(order.createdAt).slice(0, 10);
      if (day) entry.uniqueDays.add(day);
    }
  }

  for (const [phoneKey, reg] of Object.entries(promotedMap)) {
    if (!map.has(phoneKey)) {
      map.set(phoneKey, {
        key: phoneKey,
        phone: phoneKey,
        name: reg.name || 'Promoted Regular',
        orderCount: 0,
        completedCount: 0,
        cancelledCount: 0,
        bulkOrderCount: 0,
        totalSpend: 0,
        uniqueDays: new Set(),
        isPromoted: true,
      });
    } else {
      map.get(phoneKey).isPromoted = true;
    }
  }

  return Array.from(map.values())
    .map((entry) => {
      const factors = [];
      if (entry.orderCount >= 3) factors.push(`${entry.orderCount} Orders`);
      else if (entry.orderCount > 0) factors.push(`${entry.orderCount} Order${entry.orderCount > 1 ? 's' : ''}`);
      if (entry.bulkOrderCount > 0) factors.push(`Bulk Orders (${entry.bulkOrderCount})`);
      if (entry.orderCount > 0 && entry.cancelledCount === 0) factors.push('Zero No-Shows');
      if (entry.uniqueDays.size >= 2) factors.push(`${entry.uniqueDays.size} Repeat Days`);
      if (entry.totalSpend >= 300) factors.push(`R${Math.round(entry.totalSpend)} Spend`);

      return {
        ...entry,
        repeatDaysCount: entry.uniqueDays.size,
        factors,
      };
    })
    .sort((a, b) => Number(b.isPromoted) - Number(a.isPromoted) || b.orderCount - a.orderCount || b.totalSpend - a.totalSpend);
}
