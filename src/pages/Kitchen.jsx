import { useState, useEffect, useMemo } from 'react';
import { ChefHat, Clock, CheckCircle2, Play, Volume2, VolumeX, ArrowLeft, LockKeyhole, Calendar, XCircle, Trash2, History } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { updateOrderStatus, rescheduleOrder, cancelOrder, deleteOrder, subscribeToOrders, getPrepMinutesForOrder } from '../services/orderService';
import { appendActivityLog, getActivityLog, clearActivityLog } from '../lib/activityLog';
import { useHaptics } from '../hooks/useHaptics';
import { playChime, primeAudio } from '../lib/chime';
import LiquidTimer from '../components/LiquidTimer';

const DANGER_RED = '#C62828';

const QUEUE_FILTERS = [
  { id: 'all', label: 'All Tickets' },
  { id: 'now', label: 'ASAP Now' },
  { id: 'scheduled', label: 'Pre-Orders & Events' },
];

function isScheduledOrEventOrder(order) {
  const pickup = (order?.customer?.pickupTime || order?.pickup_time || '').toLowerCase();
  return Boolean(
    order?.is_preorder ||
    order?.scheduled_date ||
    order?.event_label ||
    (pickup && pickup !== 'as soon as possible')
  );
}

export default function Kitchen() {
  const [orders, setOrders] = useState([]);
  const [soundEnabled, setSoundEnabled] = useState(() => { try { const v = localStorage.getItem('ck-kitchen-sound'); return v === null ? true : v === 'true'; } catch { return true; } });
  const [activeCol, setActiveCol] = useState('pending');
  const [showDesktopLog, setShowDesktopLog] = useState(false);
  const [queueFilter, setQueueFilter] = useState('all');
  const [isShiftStarted, setIsShiftStarted] = useState(() => { try { return localStorage.getItem('ck-kitchen-shift-active') === 'true'; } catch { return false; } });
  const [logs, setLogs] = useState(() => getActivityLog());

  const [editingOrderId, setEditingOrderId] = useState(null);
  const [pickupDraft, setPickupDraft] = useState('');
  const [confirmAction, setConfirmAction] = useState(null);
  const [actionBanner, setActionBanner] = useState(null);

  const haptics = useHaptics();
  const navigate = useNavigate();

  useEffect(() => {
    try { localStorage.setItem('ck-kitchen-sound', String(soundEnabled)); } catch (err) { console.warn('Kitchen storage warning:', err); }
  }, [soundEnabled]);

  useEffect(() => {
    if (!isShiftStarted) return;

    let prevCount = null;
    const unsubscribe = subscribeToOrders((data) => {
      setOrders(data);
      if (prevCount !== null && soundEnabled && data.length > prevCount) {
        playChime();
      }
      prevCount = data.length;
    });
    return () => unsubscribe();
  }, [isShiftStarted, soundEnabled]);

  const handleStartShift = () => {
    primeAudio();
    setIsShiftStarted(true);
    try { localStorage.setItem('ck-kitchen-shift-active', 'true'); } catch (err) { console.warn('Kitchen storage warning:', err); }
    haptics.success();
  };

  const activeOrders = useMemo(
    () => orders.filter(o => ['pending', 'placed', 'preparing', 'ready'].includes(o.status)),
    [orders]
  );

  const filteredActiveOrders = useMemo(() => {
    if (queueFilter === 'now') return activeOrders.filter(o => !isScheduledOrEventOrder(o));
    if (queueFilter === 'scheduled') return activeOrders.filter(o => isScheduledOrEventOrder(o));
    return activeOrders;
  }, [activeOrders, queueFilter]);

  const handleStatusChange = async (order, newStatus) => {
    haptics.success();
    setOrders(prev => prev.map(o => o.id === order.id ? { ...o, status: newStatus, ...(newStatus === 'preparing' && !o.prepStartedAt && !o.prep_started_at ? { prepStartedAt: new Date().toISOString() } : {}) } : o));
    const saved = await updateOrderStatus(order.id, newStatus);
    if (!saved) {
      setActionBanner({ tone: 'err', text: `Status "${newStatus}" was not saved in database (check Supabase orders UPDATE policy).` });
      return;
    }
    const labelMap = { preparing: 'Started Prep', ready: 'Marked Ready', completed: 'Collected' };
    setLogs(appendActivityLog({
      action: labelMap[newStatus] || newStatus,
      orderNumber: order.orderNumber,
      orderId: order.id,
      customerName: order.customer?.name,
    }));
  };

  const openReschedule = (order) => {
    haptics.light();
    setConfirmAction(null);
    setActionBanner(null);
    setEditingOrderId(order.id);
    setPickupDraft(order.customer?.pickupTime || order.pickup_time || '');
  };

  const saveReschedule = async (order) => {
    const trimmed = pickupDraft.trim();
    if (!trimmed) return;
    const prevPickup = order.customer?.pickupTime || order.pickup_time || 'ASAP';
    haptics.success();
    setOrders(prev => prev.map(o => o.id === order.id ? { ...o, customer: { ...(o.customer || {}), pickupTime: trimmed } } : o));
    setEditingOrderId(null);
    const res = await rescheduleOrder(order.id, trimmed, order.customer);
    if (res) {
      setLogs(appendActivityLog({
        action: 'Rescheduled',
        orderNumber: order.orderNumber,
        orderId: order.id,
        customerName: order.customer?.name,
        detail: `${prevPickup} -> ${trimmed}`,
      }));
      setActionBanner({ tone: 'ok', text: `Updated pickup for #${order.orderNumber || order.id.slice(0, 6)} to "${trimmed}".` });
    } else {
      setActionBanner({ tone: 'err', text: 'Could not save pickup update.' });
    }
  };

  const handleCancelOrder = async (order) => {
    haptics.warning?.() || haptics.light();
    setConfirmAction(null);
    const result = await cancelOrder(order.id);
    if (result?.ok) {
      setOrders(prev => prev.map(o => o.id === order.id ? { ...o, status: 'cancelled' } : o));
      setLogs(appendActivityLog({
        action: 'Cancelled',
        orderNumber: order.orderNumber,
        orderId: order.id,
        customerName: order.customer?.name,
      }));
      setActionBanner({ tone: 'ok', text: 'Order cancelled.' });
    } else {
      setActionBanner({ tone: 'err', text: result?.message || 'Could not cancel order in database.' });
    }
  };

  const handleDeleteOrder = async (order) => {
    haptics.warning?.() || haptics.light();
    setConfirmAction(null);
    const result = await deleteOrder(order.id);
    if (result?.ok) {
      setOrders(prev => prev.filter(o => o.id !== order.id));
      setLogs(appendActivityLog({
        action: 'Deleted',
        orderNumber: order.orderNumber,
        orderId: order.id,
        customerName: order.customer?.name,
        detail: `R ${Number(order.total || 0).toFixed(2)}`,
      }));
      setActionBanner({ tone: 'ok', text: 'Ticket permanently deleted.' });
    } else {
      setActionBanner({ tone: 'err', text: result?.message || 'Delete blocked by database policy.' });
    }
  };

  const columns = [
    { id: 'pending', label: 'New', icon: Clock, color: 'var(--ck-brand-deep)' },
    { id: 'preparing', label: 'Cooking', icon: ChefHat, color: 'var(--ck-warm)' },
    { id: 'ready', label: 'Ready', icon: CheckCircle2, color: 'var(--ck-green)' },
    { id: 'log', label: 'Log', icon: History, color: 'var(--ck-ink)' },
  ];

  const activeLanes = columns.slice(0, 3);

  const currentColOrders = activeCol === 'log'
    ? []
    : filteredActiveOrders.filter(o => o.status === activeCol || (o.status === 'placed' && activeCol === 'pending'));

  const renderTicketCard = (order) => {
    const pickupText = order.customer?.pickupTime || order.pickup_time;
    const paymentMethod = order.payment_method || order.customer?.paymentMethod || 'eft';
    const isScheduled = isScheduledOrEventOrder(order);
    const isEditing = editingOrderId === order.id;
    const isConfirming = confirmAction?.id === order.id;

    return (
      <div
        key={order.id}
        style={{
          background: 'white',
          borderRadius: '18px',
          padding: '16px',
          boxShadow: '0 4px 14px rgba(0,0,0,0.05)',
          border: isScheduled ? '1.5px solid var(--ck-warm)' : '1px solid var(--ck-border)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '10px', gap: '8px' }}>
          <div style={{ fontWeight: 800, fontSize: '18px', color: 'var(--ck-brand-deep)' }}>
            #{order.orderNumber || order.id.substring(0, 6)}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '4px' }}>
            <div style={{ fontSize: '12px', color: 'var(--ck-ink-soft)', fontWeight: 700 }}>
              {new Date(order.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </div>
            {['preparing', 'ready'].includes(order.status) && (
              <LiquidTimer prepStartedAt={order.prepStartedAt || order.prep_started_at || order.createdAt || order.created_at || new Date().toISOString()} totalMinutes={getPrepMinutesForOrder(order)} />
            )}
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '12px', flexWrap: 'wrap' }}>
          <div style={{ fontSize: '16px', fontWeight: 800, color: 'var(--ck-ink)' }}>{order.customer?.name || 'Walk-in'}</div>
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
            <span style={{
              background: paymentMethod === 'cash_regular' ? '#FFF8E1' : '#E3F2FD',
              border: '1px solid var(--ck-border)',
              color: paymentMethod === 'cash_regular' ? '#8D6E00' : 'var(--ck-brand-deep)',
              padding: '4px 9px',
              borderRadius: '99px',
              fontSize: '11px',
              fontWeight: 800,
            }}>
              {paymentMethod === 'cash_regular' ? 'Cash (Regular)' : 'EFT'}
            </span>
            {pickupText && pickupText !== 'As soon as possible' && (
              <span style={{ background: 'var(--ck-cream)', border: '1px solid var(--ck-border)', color: 'var(--ck-brand-deep)', padding: '4px 10px', borderRadius: '99px', fontSize: '11px', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <Calendar size={12} /> {pickupText}
              </span>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '14px', background: 'var(--ck-cream)', padding: '12px', borderRadius: '12px' }}>
          {order.items?.map((item, idx) => (
            <div key={idx} style={{ fontSize: '15px', fontWeight: 700, color: 'var(--ck-ink)' }}>
              <div>
                <span style={{ color: 'var(--ck-brand-deep)', marginRight: '8px' }}>{item.qty}x</span>
                {item.name}
              </div>
              {Array.isArray(item.modifiers) && item.modifiers.length > 0 && (
                <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--ck-ink-soft)', marginTop: '2px', paddingLeft: '26px' }}>
                  {item.modifiers.map(m => m.name).join(', ')}
                </div>
              )}
            </div>
          ))}
        </div>

        {isEditing && (
          <div style={{ background: 'var(--ck-cream)', border: '1px solid var(--ck-border)', borderRadius: '12px', padding: '12px', marginBottom: '12px' }}>
            <div style={{ fontSize: '12px', fontWeight: 800, color: 'var(--ck-ink)', marginBottom: '6px' }}>Update Pickup / Slot</div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <input
                type="text"
                value={pickupDraft}
                onChange={(e) => setPickupDraft(e.target.value)}
                placeholder="e.g. 17:30 or ASAP"
                style={{ flex: 1, minWidth: '140px', padding: '10px 12px', borderRadius: '10px', border: '1px solid var(--ck-border)', fontSize: '14px', background: 'white' }}
              />
              <button type="button" onClick={() => saveReschedule(order)} style={{ padding: '10px 14px', borderRadius: '10px', border: 'none', background: 'var(--ck-brand-deep)', color: 'white', fontWeight: 800, fontSize: '13px', cursor: 'pointer' }}>
                Save
              </button>
              <button type="button" onClick={() => setEditingOrderId(null)} style={{ padding: '10px 12px', borderRadius: '10px', border: '1px solid var(--ck-border)', background: 'white', color: 'var(--ck-ink-soft)', fontWeight: 700, fontSize: '13px', cursor: 'pointer' }}>
                Close
              </button>
            </div>
          </div>
        )}

        {isConfirming && (
          <div style={{ background: '#FFF5F5', border: '1px solid #F5C6CB', borderRadius: '12px', padding: '12px', marginBottom: '12px' }}>
            <div style={{ fontSize: '13px', fontWeight: 800, color: DANGER_RED, marginBottom: '8px' }}>
              {confirmAction.type === 'delete' ? 'Permanently delete this ticket?' : 'Cancel this order?'}
            </div>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                onClick={() => confirmAction.type === 'delete' ? handleDeleteOrder(order) : handleCancelOrder(order)}
                style={{ flex: 1, minHeight: '42px', borderRadius: '10px', border: 'none', backgroundColor: DANGER_RED, color: '#FFFFFF', fontWeight: 800, fontSize: '13px', cursor: 'pointer' }}
              >
                {confirmAction.type === 'delete' ? 'Yes, Delete' : 'Yes, Cancel'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                style={{ flex: 1, minHeight: '42px', borderRadius: '10px', border: '1px solid var(--ck-border)', backgroundColor: '#FFFFFF', color: 'var(--ck-ink)', fontWeight: 700, fontSize: '13px', cursor: 'pointer' }}
              >
                Keep Order
              </button>
            </div>
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {(order.status === 'pending' || order.status === 'placed') && (
            <button onClick={() => handleStatusChange(order, 'preparing')} style={{ width: '100%', minHeight: '46px', padding: '12px', background: 'var(--ck-brand-deep)', color: 'white', border: 'none', borderRadius: '12px', fontWeight: 800, fontSize: '14px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', cursor: 'pointer' }}>
              <Play size={16} /> Start Prep
            </button>
          )}
          {order.status === 'preparing' && (
            <button onClick={() => handleStatusChange(order, 'ready')} style={{ width: '100%', minHeight: '46px', padding: '12px', background: 'var(--ck-warm)', color: 'var(--ck-charcoal)', border: 'none', borderRadius: '12px', fontWeight: 800, fontSize: '14px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', cursor: 'pointer' }}>
              <CheckCircle2 size={16} /> Mark Ready
            </button>
          )}
          {order.status === 'ready' && (
            <button onClick={() => handleStatusChange(order, 'completed')} style={{ width: '100%', minHeight: '46px', padding: '12px', background: 'var(--ck-green)', color: 'white', border: 'none', borderRadius: '12px', fontWeight: 800, fontSize: '14px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', cursor: 'pointer' }}>
              <CheckCircle2 size={16} /> Collected
            </button>
          )}

          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              onClick={() => openReschedule(order)}
              style={{ flex: 1, minHeight: '40px', background: 'var(--ck-cream)', color: 'var(--ck-ink)', border: '1px solid var(--ck-border)', borderRadius: '10px', fontWeight: 700, fontSize: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '5px', cursor: 'pointer' }}
            >
              <Calendar size={14} /> Reschedule
            </button>
            <button
              type="button"
              onClick={() => { haptics.light(); setEditingOrderId(null); setActionBanner(null); setConfirmAction({ id: order.id, type: 'cancel' }); }}
              style={{ flex: 1, minHeight: '40px', background: 'white', color: DANGER_RED, border: '1px solid var(--ck-border)', borderRadius: '10px', fontWeight: 700, fontSize: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '5px', cursor: 'pointer' }}
            >
              <XCircle size={14} /> Cancel
            </button>
            <button
              type="button"
              onClick={() => { haptics.light(); setEditingOrderId(null); setActionBanner(null); setConfirmAction({ id: order.id, type: 'delete' }); }}
              style={{ minHeight: '40px', padding: '0 12px', background: 'white', color: DANGER_RED, border: '1px solid #F5C6CB', borderRadius: '10px', fontWeight: 700, fontSize: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px', cursor: 'pointer' }}
            >
              <Trash2 size={14} /> Delete
            </button>
          </div>
        </div>
      </div>
    );
  };

  const renderActivityLog = () => (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
        <div style={{ fontSize: '14px', fontWeight: 800, color: 'var(--ck-ink)' }}>Shift Activity Log</div>
        {logs.length > 0 && (
          <button
            type="button"
            onClick={() => setLogs(clearActivityLog())}
            style={{ padding: '6px 12px', borderRadius: '8px', border: '1px solid var(--ck-border)', background: 'white', color: 'var(--ck-ink-soft)', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}
          >
            Clear Log
          </button>
        )}
      </div>
      {logs.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--ck-ink-soft)', background: 'white', borderRadius: '16px', border: '1px solid var(--ck-border)' }}>
          No ticket actions recorded yet on this device.
        </div>
      ) : (
        <div className="ck-kitchen-tickets-grid">
          {logs.map(entry => (
            <div key={entry.id} style={{ background: 'white', borderRadius: '14px', padding: '14px 16px', border: '1px solid var(--ck-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px' }}>
              <div>
                <div style={{ fontSize: '13px', fontWeight: 800, color: entry.action === 'Deleted' || entry.action === 'Cancelled' ? DANGER_RED : 'var(--ck-brand-deep)' }}>
                  {entry.action} • #{entry.orderNumber}
                </div>
                <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--ck-ink)', marginTop: '2px' }}>
                  {entry.customerName}{entry.detail ? ` — ${entry.detail}` : ''}
                </div>
              </div>
              <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--ck-ink-soft)', whiteSpace: 'nowrap' }}>
                {new Date(entry.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  if (!isShiftStarted) {
    return (
      <div style={{ height: '100dvh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: '#f4f5f7', padding: '20px', textAlign: 'center' }}>
        <div style={{ background: 'white', padding: '36px 28px', borderRadius: '24px', boxShadow: '0 10px 40px rgba(0,0,0,0.06)', maxWidth: '420px', width: '100%' }}>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '20px' }}>
            <div style={{ background: 'var(--ck-cream)', padding: '20px', borderRadius: '50%' }}>
              <ChefHat size={42} color="var(--ck-brand-deep)" />
            </div>
          </div>
          <h1 style={{ fontFamily: 'var(--ck-font-serif)', fontSize: '28px', margin: '0 0 8px', color: 'var(--ck-ink)' }}>Kitchen Terminal</h1>
          <p style={{ color: 'var(--ck-ink-soft)', fontSize: '14px', marginBottom: '28px', lineHeight: 1.5 }}>
            Start your shift to enable live tickets and order chimes on this device.
          </p>

          <button
            onClick={handleStartShift}
            style={{ width: '100%', minHeight: '54px', padding: '16px', background: 'var(--ck-brand-deep)', color: 'white', border: 'none', borderRadius: '16px', fontWeight: 800, fontSize: '17px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px' }}
          >
            <LockKeyhole size={20} /> Start Shift
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="ck-kitchen-shell">
      <header style={{ flexShrink: 0, padding: '12px 16px', background: 'white', borderBottom: '1px solid var(--ck-border)' }}>
        <div className="ck-kitchen-bar-inner">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <button onClick={() => navigate('/admin')} aria-label="Back to admin" style={{ background: 'var(--ck-cream)', border: '1px solid var(--ck-border)', width: '40px', height: '40px', borderRadius: '12px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <ArrowLeft size={18} color="var(--ck-ink)" />
            </button>
            <div>
              <h1 style={{ margin: 0, fontSize: '20px', fontFamily: 'var(--ck-font-serif)', color: 'var(--ck-ink)', lineHeight: 1.15 }}>Kitchen Display</h1>
              <p style={{ margin: '2px 0 0', fontSize: '12px', fontWeight: 700, color: 'var(--ck-ink-soft)' }}>
                {filteredActiveOrders.length} {queueFilter === 'all' ? 'Active' : 'Filtered'} • {logs.length} Logged
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <button
              type="button"
              onClick={() => { haptics.light(); setShowDesktopLog(v => !v); }}
              style={{
                background: showDesktopLog ? 'var(--ck-brand-deep)' : 'var(--ck-cream)',
                color: showDesktopLog ? 'white' : 'var(--ck-ink)',
                border: '1px solid var(--ck-border)',
                height: '40px',
                padding: '0 14px',
                borderRadius: '99px',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '12px',
                fontWeight: 800,
              }}
            >
              <History size={15} /> {showDesktopLog ? 'Back to Board' : `Shift Log (${logs.length})`}
            </button>

            <button
              onClick={() => setSoundEnabled(!soundEnabled)}
              aria-label={soundEnabled ? 'Mute chimes' : 'Enable chimes'}
              style={{ background: soundEnabled ? 'var(--ck-cream)' : 'white', border: '1px solid var(--ck-border)', width: '42px', height: '42px', borderRadius: '50%', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            >
              {soundEnabled ? <Volume2 size={18} color="var(--ck-brand-deep)" /> : <VolumeX size={18} color="var(--ck-ink-soft)" />}
            </button>
          </div>
        </div>
      </header>

      {activeCol !== 'log' && (
        <div style={{ flexShrink: 0, padding: '10px 16px', background: 'white', borderBottom: '1px solid var(--ck-border)' }}>
          <div className="ck-kitchen-filters-inner">
            <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', scrollbarWidth: 'none' }}>
              {QUEUE_FILTERS.map((qf) => {
                const active = queueFilter === qf.id;
                return (
                  <button
                    key={qf.id}
                    type="button"
                    onClick={() => { haptics.light(); setQueueFilter(qf.id); }}
                    style={{
                      padding: '7px 14px',
                      borderRadius: '99px',
                      border: active ? '1.5px solid var(--ck-brand-deep)' : '1px solid var(--ck-border)',
                      background: active ? 'var(--ck-brand-deep)' : 'var(--ck-cream)',
                      color: active ? 'white' : 'var(--ck-ink)',
                      fontSize: '12px',
                      fontWeight: 700,
                      whiteSpace: 'nowrap',
                      cursor: 'pointer',
                    }}
                  >
                    {qf.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <div className="ck-kitchen-mobile-tabs" style={{ flexShrink: 0, display: 'flex', background: 'white', borderBottom: '1px solid var(--ck-border)' }}>
        {columns.map(col => {
          const count = col.id === 'log'
            ? logs.length
            : filteredActiveOrders.filter(o => o.status === col.id || (o.status === 'placed' && col.id === 'pending')).length;
          const isActive = activeCol === col.id;
          return (
            <button
              key={col.id}
              onClick={() => { setActiveCol(col.id); haptics.light(); }}
              style={{
                flex: 1, minHeight: '62px', padding: '10px 4px', border: 'none', background: 'transparent', cursor: 'pointer',
                borderBottom: isActive ? `3px solid ${col.color}` : '3px solid transparent',
                display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '3px'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <col.icon size={15} color={isActive ? col.color : 'var(--ck-ink-soft)'} />
                <span style={{ fontSize: '12px', fontWeight: 800, color: isActive ? 'var(--ck-ink)' : 'var(--ck-ink-soft)' }}>{col.label}</span>
              </div>
              <span style={{ background: count > 0 ? (isActive ? col.color : 'var(--ck-cream)') : 'transparent', color: count > 0 ? (isActive ? 'white' : 'var(--ck-ink-soft)') : 'var(--ck-ink-soft)', padding: '2px 8px', borderRadius: '99px', fontSize: '11px', fontWeight: 800 }}>
                {count}
              </span>
            </button>
          );
        })}
      </div>

      <div className="ck-kitchen-workspace">
        <div className="ck-kitchen-workspace-inner">
          {actionBanner && (
            <div
              onClick={() => setActionBanner(null)}
              style={{
                marginBottom: '16px',
                padding: '12px 16px',
                borderRadius: '12px',
                fontSize: '13px',
                fontWeight: 700,
                cursor: 'pointer',
                background: actionBanner.tone === 'err' ? '#FDECEA' : '#E8F5E9',
                color: actionBanner.tone === 'err' ? DANGER_RED : '#1B5E20',
                border: `1px solid ${actionBanner.tone === 'err' ? '#F5C6CB' : '#C8E6C9'}`,
              }}
            >
              {actionBanner.text}
            </div>
          )}

          {/* Desktop 3-Column Kanban Board (>= 1120px) */}
          <div className="ck-kitchen-board">
            {showDesktopLog ? (
              <div style={{ gridColumn: '1 / -1' }}>{renderActivityLog()}</div>
            ) : (
              activeLanes.map(lane => {
                const laneOrders = filteredActiveOrders.filter(
                  o => o.status === lane.id || (o.status === 'placed' && lane.id === 'pending')
                );
                return (
                  <section key={lane.id} className="ck-kitchen-lane">
                    <div className="ck-kitchen-lane-header">
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <lane.icon size={18} color={lane.color} />
                        <h2 style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: 'var(--ck-ink)' }}>{lane.label}</h2>
                      </div>
                      <span style={{ background: lane.color, color: lane.id === 'preparing' ? 'var(--ck-charcoal)' : 'white', padding: '2px 10px', borderRadius: '99px', fontSize: '12px', fontWeight: 800 }}>
                        {laneOrders.length}
                      </span>
                    </div>

                    {laneOrders.length === 0 ? (
                      <div style={{ textAlign: 'center', padding: '36px 16px', color: 'var(--ck-ink-soft)', fontSize: '13px', fontWeight: 600 }}>
                        No tickets in {lane.label.toLowerCase()}
                      </div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                        {laneOrders.map(renderTicketCard)}
                      </div>
                    )}
                  </section>
                );
              })
            )}
          </div>

          {/* Mobile & Tablet View (< 1120px) */}
          <div className="ck-kitchen-single-lane">
            {activeCol === 'log' ? (
              renderActivityLog()
            ) : currentColOrders.length === 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '240px', color: 'var(--ck-ink-soft)', textAlign: 'center', padding: '24px' }}>
                <CheckCircle2 size={56} strokeWidth={1.25} style={{ marginBottom: '12px', opacity: 0.25 }} />
                <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 700 }}>No tickets in this lane</h3>
              </div>
            ) : (
              <div className="ck-kitchen-tickets-grid">
                {currentColOrders.map(renderTicketCard)}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}





