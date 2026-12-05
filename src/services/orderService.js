import { supabase } from '../lib/supabase';

function fromDb(row) {
  return {
    id: row.id,
    orderNumber: row.order_number,
    storeId: row.store_id,
    channel: row.channel,
    customer: row.customer || {},
    items: row.items || [],
    note: row.note,
    total: Number(row.total),
    status: row.status,
    statusHistory: Array.isArray(row.status_history) ? row.status_history : [],
    prepStartedAt: row.prep_started_at,
    createdAt: row.created_at,
  };
}

function normalizeHistory(raw) {
  if (Array.isArray(raw)) return raw;
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

export function getOrderItemCount(items) {
  if (!Array.isArray(items) || items.length === 0) return 1;
  const total = items.reduce((sum, item) => sum + Math.max(1, Number(item?.qty ?? item?.quantity ?? 1) || 1), 0);
  return Math.max(1, total);
}

export function getPrepMinutesForOrder(orderOrItems) {
  const items = Array.isArray(orderOrItems) ? orderOrItems : orderOrItems?.items;
  const itemCount = getOrderItemCount(items);
  // Base 8 mins for the first item + 2 mins per additional item, capped at 30 mins
  return Math.min(30, 8 + Math.max(0, itemCount - 1) * 2);
}

function toOrderError(error) {
  const msg = error?.message ?? '';
  if (msg.includes('ITEMS_UNAVAILABLE')) {
    const items = msg.split('ITEMS_UNAVAILABLE:')[1]?.trim() ?? 'some items';
    return new Error(`Sorry, ${items} just sold out. Please update your cart.`);
  }
  if (msg.includes('MENU_ITEM_NOT_FOUND')) {
    return new Error('One of your items is no longer on the menu. Please refresh.');
  }
  if (msg.includes('EMPTY_CART')) {
    return new Error('Your cart is empty.');
  }
  return new Error(msg || 'We could not place your order. Please try again.');
}

export async function createOrder({ order, items }) {
  try {
    const { data, error } = await supabase.rpc('place_order_with_inventory', {
      p_order: order,
      p_items: items.map(({ id, quantity, modifier_ids }) => ({ menu_item_id: id, quantity, modifier_ids })),
    });
    if (error) throw toOrderError(error);
    return { id: data.order_id, orderNumber: data.order_number };
  } catch (err) {
    console.error('createOrder failed:', err);
    throw err;
  }
}

export async function getOrders() {
  try {
    const { data, error } = await supabase.from('orders').select('*').order('created_at', { ascending: false }).limit(200);
    if (error) throw error;
    return (data || []).map(fromDb);
  } catch (err) {
    console.error('getOrders failed:', err);
    return [];
  }
}

export async function updateOrderStatus(id, status) {
  try {
    const { data: current } = await supabase.from('orders').select('status_history').eq('id', id).maybeSingle();
    const history = [...normalizeHistory(current?.status_history), { status, at: new Date().toISOString() }];

    const updates = { status, status_history: history };
    if (status === 'preparing') {
      updates.prep_started_at = new Date().toISOString();
    }

    const { data, error } = await supabase
      .from('orders')
      .update(updates)
      .eq('id', id)
      .select('id');

    if (error) throw error;
    if (!Array.isArray(data) || data.length === 0) {
      return { ok: false, message: `Status "${status}" was not saved in database (check Supabase orders UPDATE policy).` };
    }
    return { ok: true, id, status, status_history: history };
  } catch (err) {
    console.error('updateOrderStatus failed:', err);
    return { ok: false, message: err?.message || `Could not update status to "${status}".` };
  }
}

export async function rescheduleOrder(id, nextPickupTime, currentCustomer = {}) {
  try {
    const trimmed = String(nextPickupTime || '').trim();
    if (!trimmed) return null;

    const { data: current } = await supabase
      .from('orders')
      .select('status_history, customer')
      .eq('id', id)
      .maybeSingle();

    const baseCustomer = current?.customer && typeof current.customer === 'object'
      ? current.customer
      : currentCustomer;

    const nextCustomer = { ...baseCustomer, pickupTime: trimmed };
    const history = [
      ...normalizeHistory(current?.status_history),
      { status: 'rescheduled', pickupTime: trimmed, at: new Date().toISOString() },
    ];

    const { error } = await supabase
      .from('orders')
      .update({ customer: nextCustomer, status_history: history })
      .eq('id', id);

    if (error) throw error;
    return { id, customer: nextCustomer, status_history: history };
  } catch (err) {
    console.error('rescheduleOrder failed:', err);
    return null;
  }
}

export async function cancelOrder(orderId) {
  const { data: rpcData, error: rpcError } = await supabase.rpc('cancel_order', { p_order_id: orderId });
  if (!rpcError) {
    return { ok: true, data: rpcData };
  }

  console.warn('cancel_order RPC fallback:', rpcError.message);

  const { data: current } = await supabase
    .from('orders')
    .select('status_history')
    .eq('id', orderId)
    .maybeSingle();

  const history = [
    ...normalizeHistory(current?.status_history),
    { status: 'cancelled', at: new Date().toISOString() },
  ];

  const { data: updatedRows, error: updateError } = await supabase
    .from('orders')
    .update({ status: 'cancelled', status_history: history })
    .eq('id', orderId)
    .select('id');

  if (updateError) {
    console.error('cancelOrder update failed:', updateError);
    return { ok: false, message: updateError.message || rpcError.message || 'Could not cancel order in database.' };
  }

  if (!Array.isArray(updatedRows) || updatedRows.length === 0) {
    return {
      ok: false,
      message: 'No order row updated in Supabase (check orders RLS UPDATE policy or order ID).',
    };
  }

  return { ok: true, data: updatedRows[0] };
}

export async function deleteOrder(orderId) {
  const { data, error } = await supabase
    .from('orders')
    .delete()
    .eq('id', orderId)
    .select('id');

  if (error) {
    console.error('deleteOrder failed:', error);
    return { ok: false, deletedCount: 0, message: error.message };
  }

  const deletedCount = Array.isArray(data) ? data.length : 0;
  if (deletedCount === 0) {
    return {
      ok: false,
      deletedCount: 0,
      message: 'No row deleted in Supabase (check orders table RLS DELETE policy or ID).',
    };
  }

  return { ok: true, deletedCount };
}

export function subscribeToOrders(callback) {
  getOrders().then(callback);

  const channel = supabase
    .channel('orders-stream')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, async () => {
      const next = await getOrders();
      callback(next);
    })
    .subscribe();

  return () => { supabase.removeChannel(channel); };
}

export const ORDER_FLOW = ['placed', 'preparing', 'ready', 'completed'];
export const STATUS_LABELS = { placed: 'New', preparing: 'Preparing', ready: 'Ready', completed: 'Completed', cancelled: 'Cancelled' };
