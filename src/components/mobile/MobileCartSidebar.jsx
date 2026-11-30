/* eslint-disable react-hooks/set-state-in-effect */
import { useState, useEffect } from 'react';
import { motion, AnimatePresence, useDragControls } from 'framer-motion';
import { Check, ShoppingBag, X, Minus, Plus } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { useStore } from '../../context/StoreContext';
import { usePrefs } from '../../context/PreferencesContext';
import { useAuth } from '../../context/AuthContext';
import { createOrder } from '../../services/orderService';
import { getProfile } from '../../services/customerService';
import { getDeviceId } from '../../lib/supabase';
import { generateEftReference, isAdminPromotedRegular } from '../../lib/customerTrust';
import { playSuccess } from '../../lib/chime';
import { burstConfetti } from '../../lib/confetti';
import { useHaptics } from '../../hooks/useHaptics';
import CheckoutForm from './cart/CheckoutForm';
import MobileItemModal from './MobileItemModal';

const FALLBACK_IMG = "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?q=80&w=200&auto=format&fit=crop";

function buildPickupSummary(customer) {
  const mode = customer.scheduleMode || 'asap';
  if (mode === 'asap') {
    return { isPreorder: false, pickupTime: 'As soon as possible', scheduledDate: null, scheduledSlot: null, eventLabel: null };
  }
  const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0];
  const dateStr = mode === 'tomorrow' ? tomorrow : (customer.scheduledDate || tomorrow);
  const forEvent = Boolean(customer.matchedEventTitle && customer.forEventChoice === true);
  const eventLabel = forEvent ? customer.matchedEventTitle : null;

  const hasExplicitTime =
    (!forEvent || !customer.matchedEventAllDay || customer.wantsTimeSlot) &&
    (customer.timeMode === 'custom' || customer.wantsTimeSlot || !forEvent);

  const timeStr = hasExplicitTime
    ? (customer.timeMode === 'custom' ? (customer.customTime || '14:30') : (customer.scheduledSlot || '14:00 – 15:00'))
    : 'All-Day Event';

  const dayLabel = mode === 'tomorrow' ? `Tomorrow (${dateStr})` : dateStr;
  const eventPart = eventLabel ? ` • ${eventLabel}` : '';

  return {
    isPreorder: true,
    pickupTime: `${dayLabel}${eventPart} • ${timeStr}`,
    scheduledDate: dateStr,
    scheduledSlot: hasExplicitTime ? timeStr : null,
    eventLabel,
  };
}

export default function MobileCartSidebar({ open, onClose, onToast = () => {} }) {
  const haptics = useHaptics();
  const dragControls = useDragControls();

  const [step, setStep] = useState('cart');
  const [isPlacing, setIsPlacing] = useState(false);
  const [customer, setCustomer] = useState({ name: '', phone: '', scheduleMode: 'asap', paymentMethod: 'eft', eftRef: '' });
  const [editingLine, setEditingLine] = useState(null);

  const { cart, updateItem, changeQty, removeItem, clearCart, total, lineKey } = useCart();
  const { store } = useStore();
  const { prefs } = usePrefs();
  const { user, profile, saveCustomerDetails } = useAuth();

  useEffect(() => {
    const saved = getProfile() || {};
    const meta = user?.user_metadata || {};
    const resolvedName =
      profile?.full_name ||
      meta.full_name ||
      meta.name ||
      saved.name ||
      '';
    const resolvedPhone =
      profile?.phone ||
      meta.phone ||
      saved.phone ||
      '';

    setCustomer((prev) => {
      const nextName = prev.name || resolvedName;
      const nextPhone = prev.phone || resolvedPhone;
      return {
        ...prev,
        name: nextName,
        phone: nextPhone,
        eftRef: prev.eftRef || generateEftReference(nextName, prev.refCode),
      };
    });
  }, [user, profile, open]);

  useEffect(() => {
    if (!open) {
      setTimeout(() => setStep('cart'), 300);
      setEditingLine(null);
    }
  }, [open]);

  const hasSoldOut = cart.some(item => item.available === false);

  const handlePlaceOrder = async () => {
    if (!store || !cart.length || isPlacing) return;
    if (hasSoldOut) return onToast('Please remove sold out items.');
    if (!customer.name.trim()) return onToast('Please enter your name');
    if (customer.phone.trim().length < 9) return onToast('Please enter a valid phone number');

    const promoted = isAdminPromotedRegular(customer.phone);
    const payMethod = customer.paymentMethod === 'cash_regular' && promoted ? 'cash_regular' : 'eft';
    const appEftRef = customer.eftRef || generateEftReference(customer.name, customer.refCode);

    if (customer.paymentMethod === 'cash_regular' && !promoted) {
      return onToast('Cash is only for Admin-promoted trusted regulars.');
    }

    const schedule = buildPickupSummary(customer);

    setIsPlacing(true);
    try {
      await createOrder({
        order: {
          customer_name: customer.name.trim(),
          customer_phone: customer.phone.trim(),
          payment_method: payMethod,
          payment_status: payMethod === 'eft' ? 'pending_eft' : 'regular_cash',
          payment_ref: payMethod === 'eft' ? appEftRef : 'ADMIN_PROMOTED_REGULAR_CASH',
          pickup_time: schedule.pickupTime,
          is_preorder: schedule.isPreorder,
          scheduled_date: schedule.scheduledDate,
          scheduled_slot: schedule.scheduledSlot,
          event_label: schedule.eventLabel,
          store_id: store.id,
          user_id: user?.id,
          device_id: getDeviceId() || 'guest'
        },
        items: cart.map(item => ({
          id: item.id,
          quantity: item.qty,
          modifier_ids: (item.modifiers || []).map(m => m.id)
        }))
      });

      await saveCustomerDetails({ name: customer.name.trim(), phone: customer.phone.trim() });

      setStep('success');
      if (prefs.sound) playSuccess();
      if (prefs.confetti) burstConfetti();
      haptics.success();
      clearCart();
    } catch (err) {
      haptics.error();
      onToast(err.message || 'Failed to place order.');
    } finally {
      setIsPlacing(false);
    }
  };

  const handleEditSave = (item, options) => {
    updateItem(editingLine.lineKey, item, options);
    setEditingLine(null);
    haptics.success();
  };

  return (
    <>
      <div className={`m-cart-overlay ${open ? 'open' : ''}`} onClick={onClose}/>

      <motion.div
        style={{ position: 'fixed', bottom: 0, left: 0, right: 0, background: 'var(--ck-cream)', borderRadius: '24px 24px 0 0', zIndex: 9999, height: '90dvh', display: 'flex', flexDirection: 'column', boxShadow: '0 -10px 40px rgba(0,0,0,0.2)', overflow: 'hidden' }}
        initial={{ y: "100%" }}
        animate={{ y: open ? 0 : "100%" }}
        transition={{ type: "spring", damping: 22, stiffness: 250, bounce: 0.2 }}
        drag="y"
        dragControls={dragControls}
        dragConstraints={{ top: 0 }}
        dragElastic={{ top: 0, bottom: 0.5 }}
        onDragEnd={(e, info) => { if (info.offset.y > 100 || info.velocity.y > 500) onClose(); }}
      >
        <div
          style={{ padding: '12px 20px 10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--ck-border)', flexShrink: 0, touchAction: 'none', background: 'var(--ck-cream)' }}
          onPointerDown={(e) => dragControls.start(e)}
        >
          <div style={{ width: '40px', height: '4px', background: 'var(--ck-border)', borderRadius: '4px', position: 'absolute', top: '6px', left: '50%', transform: 'translateX(-50%)' }} />
          <h3 style={{ margin: '6px 0 0', fontSize: '18px', fontWeight: 800 }}>
            {step === 'cart' ? 'Your Cart' : step === 'checkout' ? 'Checkout' : 'Order Placed'}
          </h3>
          <button onClick={onClose} style={{ background: 'transparent', border: 'none', cursor: 'pointer', padding: '4px' }}><X size={24} /></button>
        </div>

        <AnimatePresence mode="wait">
          {step === 'cart' && (
            <motion.div key="cart" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
              <div style={{ flex: 1, overflowY: 'auto', padding: '20px' }}>
                {cart.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '60px 20px', color: 'var(--ck-ink-soft)' }}>
                    <ShoppingBag size={48} style={{ opacity: 0.2, marginBottom: '16px' }} />
                    <p style={{ fontSize: '16px', fontWeight: 600 }}>Your cart is empty</p>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {cart.map(item => {
                      const key = lineKey(item);
                      const isSoldOut = item.available === false;
                      return (
                        <div key={key} style={{ display: 'flex', gap: '12px', background: 'white', padding: '14px', borderRadius: '18px', border: '1px solid var(--ck-border)', alignItems: 'center', opacity: isSoldOut ? 0.65 : 1 }}>
                          <img src={item.image_url || FALLBACK_IMG} alt={item.name} style={{ width: '56px', height: '56px', borderRadius: '12px', objectFit: 'cover', flexShrink: 0 }} />
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontWeight: 700, fontSize: '15px', color: 'var(--ck-ink)' }}>
                              {item.name}
                              {isSoldOut && <span style={{ marginLeft: '6px', fontSize: '11px', fontWeight: 800, color: 'var(--ck-achaar-red)', textTransform: 'uppercase' }}>Sold Out</span>}
                            </div>
                            {Array.isArray(item.modifiers) && item.modifiers.length > 0 && (
                              <div style={{ fontSize: '12px', color: 'var(--ck-ink-soft)', marginTop: '2px' }}>
                                {item.modifiers.map(m => m.name).join(', ')}
                              </div>
                            )}
                            <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--ck-brand-deep)', marginTop: '4px' }}>
                              R {(item.price * item.qty).toFixed(2)}
                            </div>
                            <div style={{ display: 'flex', gap: '12px', marginTop: '8px' }}>
                              <button onClick={() => setEditingLine({ lineKey: key, item })} style={{ background: 'transparent', border: 'none', color: 'var(--ck-ink-soft)', fontSize: '12px', fontWeight: 700, cursor: 'pointer', padding: 0 }}>Edit</button>
                              <button onClick={() => removeItem(key)} style={{ background: 'transparent', border: 'none', color: 'var(--ck-achaar-red)', fontSize: '12px', fontWeight: 700, cursor: 'pointer', padding: 0 }}>Remove</button>
                            </div>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'var(--ck-cream)', padding: '6px 10px', borderRadius: '99px', border: '1px solid var(--ck-border)' }}>
                            <button onClick={() => changeQty(key, -1)} style={{ background: 'transparent', border: 'none', cursor: 'pointer', padding: '2px', display: 'flex' }}><Minus size={14} /></button>
                            <span style={{ fontWeight: 800, fontSize: '14px', minWidth: '16px', textAlign: 'center' }}>{item.qty}</span>
                            <button disabled={isSoldOut} onClick={() => changeQty(key, 1)} style={{ background: 'transparent', border: 'none', cursor: isSoldOut ? 'not-allowed' : 'pointer', padding: '2px', display: 'flex' }}><Plus size={14} /></button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {cart.length > 0 && (
                <div style={{ padding: '20px', background: 'white', borderTop: '1px solid var(--ck-border)', flexShrink: 0 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', fontSize: '18px', fontWeight: 800 }}>
                    <span>Total</span>
                    <span>R {total.toFixed(2)}</span>
                  </div>
                  <button
                    disabled={hasSoldOut}
                    onClick={() => {
                      haptics.light();
                      setCustomer((prev) => ({
                        ...prev,
                        eftRef: prev.eftRef || generateEftReference(prev.name, prev.refCode),
                      }));
                      setStep('checkout');
                    }}
                    style={{ width: '100%', padding: '16px', background: hasSoldOut ? '#94a3b8' : 'var(--ck-brand-deep)', color: 'white', border: 'none', borderRadius: '99px', fontWeight: 800, fontSize: '16px', cursor: hasSoldOut ? 'not-allowed' : 'pointer' }}
                  >
                    {hasSoldOut ? 'Remove Sold Out Items' : 'Continue to Checkout'}
                  </button>
                </div>
              )}
            </motion.div>
          )}

          {step === 'checkout' && (
            <motion.div key="checkout" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
              <CheckoutForm
                cart={cart}
                total={total}
                customer={customer}
                setCustomer={setCustomer}
                onBack={() => setStep('cart')}
                onSubmit={handlePlaceOrder}
                isPlacing={isPlacing}
                isSignedIn={Boolean(user)}
              />
            </motion.div>
          )}

          {step === 'success' && (
            <motion.div key="success" initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '32px', textAlign: 'center' }}>
              <div style={{ width: '72px', height: '72px', borderRadius: '50%', background: 'var(--ck-green)', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '20px' }}>
                <Check size={36} strokeWidth={3} />
              </div>
              <h2 style={{ fontFamily: 'var(--ck-font-serif)', fontSize: '28px', margin: '0 0 8px' }}>Order received!</h2>
              {(customer.paymentMethod || 'eft') === 'eft' && (
                <div style={{ background: 'white', border: '1px solid var(--ck-border)', borderRadius: '12px', padding: '10px 14px', marginBottom: '12px', fontSize: '13px', fontWeight: 700, color: 'var(--ck-ink)' }}>
                  EFT Ref: <span style={{ fontFamily: 'monospace', color: 'var(--ck-brand-deep)' }}>{customer.eftRef}</span>
                </div>
              )}
              <p style={{ color: 'var(--ck-ink-soft)', margin: '0 0 28px', lineHeight: 1.5 }}>We&apos;ll have it ready for your selected time. You can track the status live.</p>
              <button onClick={onClose} style={{ width: '100%', padding: '16px', background: 'var(--ck-brand-deep)', color: 'white', border: 'none', borderRadius: '99px', fontWeight: 800, fontSize: '16px', cursor: 'pointer' }}>Done</button>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      <MobileItemModal
        item={editingLine ? { ...editingLine.item, id: editingLine.item.id } : null}
        open={Boolean(editingLine)}
        onClose={() => setEditingLine(null)}
        onAdd={handleEditSave}
      />
    </>
  );
}
