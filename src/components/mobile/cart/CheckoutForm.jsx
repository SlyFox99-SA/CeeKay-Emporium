import { useState } from 'react';
import { ArrowLeft, User, Phone, CheckCircle2, Pencil } from 'lucide-react';

export default function CheckoutForm({ cart, total, customer, setCustomer, onBack, onSubmit, isPlacing, isSignedIn = false }) {
  const hasSavedName = Boolean(customer.name && customer.name.trim());
  const hasSavedPhone = Boolean(customer.phone && customer.phone.trim().length >= 9);
  const [editingContact, setEditingContact] = useState(false);

  const showCompactCard = isSignedIn && hasSavedName && hasSavedPhone && !editingContact;
  const showNameInput = !isSignedIn || !hasSavedName || editingContact;
  const showPhoneInput = !isSignedIn || !hasSavedPhone || editingContact;

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      <div style={{ flex: 1, overflowY: 'auto', padding: '0 20px' }}>
        <button onClick={onBack} style={{ background: 'transparent', border: 'none', color: 'var(--ck-ink-soft)', display: 'flex', alignItems: 'center', gap: '8px', padding: '16px 0', fontWeight: 600, cursor: 'pointer' }}>
          <ArrowLeft size={16} /> Back to cart
        </button>

        <div style={{ background: 'white', borderRadius: '16px', padding: '16px', marginBottom: '16px', border: '1px solid var(--ck-border)' }}>
          <h4 style={{ margin: '0 0 12px', fontSize: '16px', fontWeight: 800 }}>Order Summary</h4>
          {cart.map(item => (
            <div key={item.lineKey || item.id} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px', fontSize: '14px', color: 'var(--ck-ink-soft)' }}>
              <span>{item.qty}x {item.name}</span>
              <span>R {(item.price * item.qty).toFixed(2)}</span>
            </div>
          ))}
        </div>

        {showCompactCard ? (
          <div style={{ background: 'white', borderRadius: '16px', padding: '16px', marginBottom: '20px', border: '1px solid var(--ck-border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <CheckCircle2 size={20} color="var(--ck-brand-deep)" />
              <div>
                <div style={{ fontWeight: 800, fontSize: '15px', color: 'var(--ck-ink)' }}>{customer.name}</div>
                <div style={{ fontSize: '13px', color: 'var(--ck-ink-soft)' }}>{customer.phone}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setEditingContact(true)}
              style={{ background: 'var(--ck-cream)', border: '1px solid var(--ck-border)', borderRadius: '99px', padding: '6px 12px', fontSize: '12px', fontWeight: 700, color: 'var(--ck-ink)', display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer' }}
            >
              <Pencil size={12} /> Change
            </button>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginBottom: '24px' }}>
            {isSignedIn && hasSavedName && !editingContact && (
              <div style={{ background: 'white', borderRadius: '14px', padding: '12px 16px', border: '1px solid var(--ck-border)', display: 'flex', alignItems: 'center', gap: '10px', fontSize: '14px', fontWeight: 700, color: 'var(--ck-ink)' }}>
                <CheckCircle2 size={18} color="var(--ck-brand-deep)" />
                <span>Ordering as {customer.name}</span>
              </div>
            )}

            {showNameInput && (
              <label className="m-field">
                <span className="m-label" style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: 600, color: 'var(--ck-ink-soft)', marginBottom: '8px' }}><User size={14} /> Your Name</span>
                <input placeholder="e.g. Bongani" value={customer.name} onChange={e => setCustomer({...customer, name: e.target.value})} style={{ width: '100%', padding: '16px', borderRadius: '12px', border: '1px solid var(--ck-border)', fontSize: '16px' }} />
              </label>
            )}

            {showPhoneInput && (
              <label className="m-field">
                <span className="m-label" style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: 600, color: 'var(--ck-ink-soft)', marginBottom: '8px' }}><Phone size={14} /> Phone Number (saved to your profile)</span>
                <input placeholder="082 123 4567" type="tel" value={customer.phone} onChange={e => setCustomer({...customer, phone: e.target.value})} style={{ width: '100%', padding: '16px', borderRadius: '12px', border: '1px solid var(--ck-border)', fontSize: '16px' }} />
              </label>
            )}
          </div>
        )}
      </div>

      <div style={{ padding: '20px', background: 'white', borderTop: '1px solid var(--ck-border)', flexShrink: 0 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', fontSize: '18px', fontWeight: 800 }}>
          <span>Total to pay</span>
          <span>R {total.toFixed(2)}</span>
        </div>

        <button onClick={onSubmit} disabled={isPlacing} style={{ width: '100%', padding: '16px', background: 'var(--ck-brand-deep)', color: 'white', border: 'none', borderRadius: '99px', fontWeight: 800, fontSize: '16px', cursor: 'pointer' }}>
          {isPlacing ? 'Processing...' : 'Place Order'}
        </button>
      </div>
    </div>
  );
}
