import { useState, useEffect, useMemo } from 'react';
import { ChefHat, Clock, CheckCircle2, Play, Volume2, VolumeX, ArrowLeft, LockKeyhole, Calendar } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { updateOrderStatus, subscribeToOrders } from '../services/orderService';
import { useHaptics } from '../hooks/useHaptics';
import { playChime, primeAudio } from '../lib/chime';
import LiquidTimer from '../components/LiquidTimer';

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
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [activeCol, setActiveCol] = useState('pending');
  const [queueFilter, setQueueFilter] = useState('all');
  const [isShiftStarted, setIsShiftStarted] = useState(false);

  const haptics = useHaptics();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isShiftStarted) return;

    const unsubscribe = subscribeToOrders((data) => {
      setOrders(data);
      if (soundEnabled && data.length > orders.length) {
        playChime();
      }
    });
    return () => unsubscribe();
  }, [isShiftStarted, soundEnabled, orders.length]);

  const handleStartShift = () => {
    primeAudio();
    setIsShiftStarted(true);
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

  const handleStatusChange = async (id, newStatus) => {
    haptics.success();
    setOrders(prev => prev.map(o => o.id === id ? { ...o, status: newStatus } : o));
    await updateOrderStatus(id, newStatus);
  };

  const columns = [
    { id: 'pending', label: 'New', icon: Clock, color: 'var(--ck-brand-deep)' },
    { id: 'preparing', label: 'Cooking', icon: ChefHat, color: 'var(--ck-warm)' },
    { id: 'ready', label: 'Ready', icon: CheckCircle2, color: 'var(--ck-green)' },
  ];

  const currentColOrders = filteredActiveOrders.filter(
    o => o.status === activeCol || (o.status === 'placed' && activeCol === 'pending')
  );

  if (!isShiftStarted) {
    return (
      <div style={{ height: '100dvh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: '#f4f5f7', padding: '20px', textAlign: 'center' }}>
        <div style={{ background: 'white', padding: '32px 24px', borderRadius: '24px', boxShadow: '0 10px 40px rgba(0,0,0,0.06)', maxWidth: '400px', width: '100%' }}>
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
    <div style={{ height: '100dvh', display: 'flex', flexDirection: 'column', background: '#f4f5f7', overflow: 'hidden' }}>
      <header style={{ flexShrink: 0, display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px', background: 'white', borderBottom: '1px solid var(--ck-border)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <button onClick={() => navigate('/admin')} aria-label="Back to admin" style={{ background: 'var(--ck-cream)', border: '1px solid var(--ck-border)', width: '40px', height: '40px', borderRadius: '12px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <ArrowLeft size={18} color="var(--ck-ink)" />
          </button>
          <div>
            <h1 style={{ margin: 0, fontSize: '18px', fontFamily: 'var(--ck-font-serif)', color: 'var(--ck-ink)', lineHeight: 1.15 }}>Kitchen</h1>
            <p style={{ margin: '2px 0 0', fontSize: '12px', fontWeight: 700, color: 'var(--ck-ink-soft)' }}>
              {filteredActiveOrders.length} {queueFilter === 'all' ? 'Active' : 'Filtered'}
            </p>
          </div>
        </div>

        <button
          onClick={() => setSoundEnabled(!soundEnabled)}
          aria-label={soundEnabled ? 'Mute chimes' : 'Enable chimes'}
          style={{ background: soundEnabled ? 'var(--ck-cream)' : 'white', border: '1px solid var(--ck-border)', width: '42px', height: '42px', borderRadius: '50%', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
        >
          {soundEnabled ? <Volume2 size={18} color="var(--ck-brand-deep)" /> : <VolumeX size={18} color="var(--ck-ink-soft)" />}
        </button>
      </header>

      <div style={{ flexShrink: 0, display: 'flex', gap: '8px', overflowX: 'auto', padding: '10px 16px', background: 'white', borderBottom: '1px solid var(--ck-border)', scrollbarWidth: 'none' }}>
        {QUEUE_FILTERS.map((qf) => {
          const active = queueFilter === qf.id;
          return (
            <button
              key={qf.id}
              type="button"
              onClick={() => { haptics.light(); setQueueFilter(qf.id); }}
              style={{
                padding: '7px 13px',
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

      <div style={{ flexShrink: 0, display: 'flex', background: 'white', borderBottom: '1px solid var(--ck-border)' }}>
        {columns.map(col => {
          const count = filteredActiveOrders.filter(o => o.status === col.id || (o.status === 'placed' && col.id === 'pending')).length;
          const isActive = activeCol === col.id;
          return (
            <button
              key={col.id}
              onClick={() => { setActiveCol(col.id); haptics.light(); }}
              style={{
                flex: 1, minHeight: '62px', padding: '10px 6px', border: 'none', background: 'transparent', cursor: 'pointer',
                borderBottom: isActive ? `3px solid ${col.color}` : '3px solid transparent',
                display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '3px'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                <col.icon size={16} color={isActive ? col.color : 'var(--ck-ink-soft)'} />
                <span style={{ fontSize: '12px', fontWeight: 800, color: isActive ? 'var(--ck-ink)' : 'var(--ck-ink-soft)' }}>{col.label}</span>
              </div>
              <span style={{ background: count > 0 ? (isActive ? col.color : 'var(--ck-cream)') : 'transparent', color: count > 0 ? (isActive ? 'white' : 'var(--ck-ink-soft)') : 'var(--ck-ink-soft)', padding: '2px 9px', borderRadius: '99px', fontSize: '11px', fontWeight: 800 }}>
                {count}
              </span>
            </button>
          );
        })}
      </div>

      <div style={{ flex: 1, overflowY: 'auto', padding: '16px', paddingBottom: 'calc(84px + env(safe-area-inset-bottom))' }}>
        {currentColOrders.length === 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '240px', color: 'var(--ck-ink-soft)', textAlign: 'center', padding: '24px' }}>
            <CheckCircle2 size={56} strokeWidth={1.25} style={{ marginBottom: '12px', opacity: 0.25 }} />
            <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 700 }}>No tickets in this lane</h3>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {currentColOrders.map(order => {
              const pickupText = order.customer?.pickupTime || order.pickup_time;
              const isScheduled = isScheduledOrEventOrder(order);
              return (
                <div key={order.id} style={{ background: 'white', borderRadius: '18px', padding: '16px', boxShadow: '0 4px 14px rgba(0,0,0,0.05)', border: isScheduled ? '1.5px solid var(--ck-warm)' : '1px solid var(--ck-border)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '10px', gap: '8px' }}>
                    <div style={{ fontWeight: 800, fontSize: '18px', color: 'var(--ck-brand-deep)' }}>#{order.orderNumber || order.id.substring(0, 6)}</div>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '4px' }}>
                      <div style={{ fontSize: '12px', color: 'var(--ck-ink-soft)', fontWeight: 700 }}>
                        {new Date(order.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </div>
                      {['preparing', 'ready'].includes(order.status) && (
                        <LiquidTimer prepStartedAt={order.prepStartedAt} totalMinutes={12} />
                      )}
                    </div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '12px', flexWrap: 'wrap' }}>
                    <div style={{ fontSize: '16px', fontWeight: 800, color: 'var(--ck-ink)' }}>{order.customer?.name || 'Walk-in'}</div>
                    {pickupText && pickupText !== 'As soon as possible' && (
                      <span style={{ background: 'var(--ck-cream)', border: '1px solid var(--ck-border)', color: 'var(--ck-brand-deep)', padding: '4px 10px', borderRadius: '99px', fontSize: '11px', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <Calendar size={12} /> {pickupText}
                      </span>
                    )}
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '16px', background: 'var(--ck-cream)', padding: '12px', borderRadius: '12px' }}>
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

                  <div style={{ display: 'flex', gap: '8px' }}>
                    {(order.status === 'pending' || order.status === 'placed') && (
                      <button onClick={() => handleStatusChange(order.id, 'preparing')} style={{ flex: 1, minHeight: '50px', padding: '14px', background: 'var(--ck-brand-deep)', color: 'white', border: 'none', borderRadius: '14px', fontWeight: 800, fontSize: '15px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', cursor: 'pointer' }}>
                        <Play size={18} /> Start Prep
                      </button>
                    )}
                    {order.status === 'preparing' && (
                      <button onClick={() => handleStatusChange(order.id, 'ready')} style={{ flex: 1, minHeight: '50px', padding: '14px', background: 'var(--ck-warm)', color: 'var(--ck-charcoal)', border: 'none', borderRadius: '14px', fontWeight: 800, fontSize: '15px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', cursor: 'pointer' }}>
                        <CheckCircle2 size={18} /> Mark Ready
                      </button>
                    )}
                    {order.status === 'ready' && (
                      <button onClick={() => handleStatusChange(order.id, 'completed')} style={{ flex: 1, minHeight: '50px', padding: '14px', background: 'var(--ck-green)', color: 'white', border: 'none', borderRadius: '14px', fontWeight: 800, fontSize: '15px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', cursor: 'pointer' }}>
                        <CheckCircle2 size={18} /> Collected
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
