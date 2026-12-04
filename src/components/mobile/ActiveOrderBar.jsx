/* eslint-disable react-hooks/set-state-in-effect */
import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { ChefHat, ChevronRight, X } from 'lucide-react';
import { supabase, getDeviceId } from '../../lib/supabase';
import { useHaptics } from '../../hooks/useHaptics';
import { fireOrderAlert } from '../../lib/nativeNotifications';

const ALERTS_STORAGE_KEY = 'ceekay_order_alerts_v1';

const STATUS_LABELS = {
  pending: 'Awaiting payment',
  placed: 'Order received',
  preparing: 'Cooking now',
  ready: 'Ready for collection',
  completed: 'Order completed',
};

export function readStoredAlerts() {
  try {
    const raw = localStorage.getItem(ALERTS_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeStoredAlerts(alerts) {
  try {
    localStorage.setItem(ALERTS_STORAGE_KEY, JSON.stringify(alerts.slice(0, 25)));
    window.dispatchEvent(new Event('ceekay_alerts_updated'));
  } catch {
    // Ignore storage quota errors
  }
}

export function pushOrderAlert(entry) {
  const current = readStoredAlerts();
  const next = [
    {
      id: `${entry.orderId}-${entry.status}-${Date.now()}`,
      orderId: entry.orderId,
      orderNumber: entry.orderNumber,
      status: entry.status,
      title: entry.title,
      body: entry.body,
      createdAt: new Date().toISOString(),
      unread: true,
    },
    ...current,
  ];
  writeStoredAlerts(next);
}

export default function ActiveOrderBar() {
  const [activeOrder, setActiveOrder] = useState(null);
  const [isVisible, setIsVisible] = useState(false);
  const lastStatusByOrderRef = useRef(new Map());

  const navigate = useNavigate();
  const haptics = useHaptics();

  const checkActiveOrder = async () => {
    const { data } = await supabase
      .from('orders')
      .select('*')
      .eq('device_id', getDeviceId())
      .in('status', ['pending', 'placed', 'preparing', 'ready'])
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (data) {
      setActiveOrder(data);
      const prevStatus = lastStatusByOrderRef.current.get(data.id);
      if (prevStatus && prevStatus !== data.status) {
        const refCode = data.order_number || data.id.split('-')[0].toUpperCase();
        const label = STATUS_LABELS[data.status] || data.status;
        const alertPayload = {
          orderId: data.id,
          orderNumber: refCode,
          status: data.status,
          title: `Order #${refCode} • ${label}`,
          body:
            data.status === 'ready'
              ? 'Your order is hot and ready for collection!'
              : `Status changed to ${label}. Tap to view progress.`,
        };
        pushOrderAlert(alertPayload);
        haptics.success();
        fireOrderAlert(alertPayload);
        setIsVisible(true);
      }
      lastStatusByOrderRef.current.set(data.id, data.status);
    } else {
      setActiveOrder(null);
    }
  };

  useEffect(() => {
    checkActiveOrder();

    const channel = supabase
      .channel('active-order-bar')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, () => {
        checkActiveOrder();
      })
      .subscribe();

    return () => supabase.removeChannel(channel);
  }, []);

  useEffect(() => {
    const handleOrderPlaced = () => {
      checkActiveOrder();
      setIsVisible(true);
    };

    window.addEventListener('order_placed', handleOrderPlaced);
    return () => window.removeEventListener('order_placed', handleOrderPlaced);
  }, []);

  useEffect(() => {
    if (!isVisible) return;
    const timer = setTimeout(() => {
      setIsVisible(false);
    }, 8000);
    return () => clearTimeout(timer);
  }, [isVisible]);

  if (!activeOrder || !isVisible) return null;

  const displayId = activeOrder.order_number
    ? activeOrder.order_number
    : activeOrder.id.split('-')[0].toUpperCase();

  const statusText = STATUS_LABELS[activeOrder.status] || 'Order in progress';

  return (
    <AnimatePresence>
      <motion.div
        initial={{ y: 100, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 100, opacity: 0 }}
        transition={{ type: 'spring', damping: 25, stiffness: 300 }}
        onClick={() => {
          haptics.light();
          navigate(`/order/${activeOrder.id}`);
          setIsVisible(false);
        }}
        style={{
          position: 'fixed',
          bottom: 'calc(80px + env(safe-area-inset-bottom))',
          left: '20px',
          right: '20px',
          background: '#0F2E4A',
          borderRadius: '99px',
          padding: '12px 16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          boxShadow: '0 8px 30px rgba(15, 46, 74, 0.3)',
          zIndex: 90,
          cursor: 'pointer',
          border: '1px solid rgba(255,255,255,0.1)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div
            style={{
              background: 'rgba(255,255,255,0.1)',
              width: '32px',
              height: '32px',
              borderRadius: '50%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <ChefHat size={18} color="#D4AF37" />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontSize: '14px', fontWeight: 800, color: 'white' }}>{statusText}</span>
            <span style={{ fontSize: '11px', color: 'rgba(255,255,255,0.7)', fontWeight: 500 }}>
              #{displayId} • Tap to track
            </span>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <ChevronRight size={20} color="rgba(255,255,255,0.5)" />
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsVisible(false);
            }}
            style={{ background: 'transparent', border: 'none', padding: '4px', cursor: 'pointer', display: 'flex' }}
          >
            <X size={16} color="rgba(255,255,255,0.5)" />
          </button>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
