import { useState } from 'react';
import { User, Volume2, Sparkles, Zap, LogOut, Shield, Info, Bell, Phone, Pencil, Check, Store, MapPin, Hammer } from 'lucide-react';
import { motion } from 'framer-motion';
import { usePrefs } from '../context/PreferencesContext';
import { useStore } from '../context/StoreContext';
import { useAuth } from '../context/AuthContext';
import { useHaptics } from '../hooks/useHaptics';
import { usePushNotifications } from '../hooks/usePushNotifications';
import { getProfile } from '../services/customerService';
import { playPop, playSuccess } from '../lib/chime';
import { openGoogleMaps } from '../lib/mapsUtils';
import AuthModal from './mobile/AuthModal';

const Toggle = ({ isOn, onToggle, disabled }) => (
  <motion.div
    onClick={disabled ? undefined : onToggle}
    style={{
      width: '52px', height: '32px', borderRadius: '16px',
      background: isOn ? 'var(--ck-brand-deep)' : '#e2e8f0',
      display: 'flex', alignItems: 'center', padding: '2px',
      cursor: disabled ? 'not-allowed' : 'pointer',
      justifyContent: isOn ? 'flex-end' : 'flex-start',
      opacity: disabled ? 0.5 : 1
    }}
  >
    <motion.div
      layout transition={{ type: "spring", stiffness: 700, damping: 30 }}
      style={{ width: '28px', height: '28px', borderRadius: '50%', background: 'white', boxShadow: '0 2px 4px rgba(0,0,0,0.2)' }}
    />
  </motion.div>
);

export default function MobileProfile() {
  const { prefs, togglePref } = usePrefs();
  const { store } = useStore();
  const { user, profile, saveCustomerDetails, signOut } = useAuth();
  const { isSubscribed, loading: pushLoading, subscribe, unsubscribe } = usePushNotifications();
  const haptics = useHaptics();
  const [authOpen, setAuthOpen] = useState(false);

  const metaName = user?.user_metadata?.full_name || user?.user_metadata?.name || '';
  const localSaved = getProfile() || {};
  const displayName = profile?.full_name || metaName || localSaved.name || (user?.email ? user.email.split('@')[0] : 'Guest');
  const savedPhone = profile?.phone || user?.user_metadata?.phone || localSaved.phone || '';

  const [editingDetails, setEditingDetails] = useState(false);
  const [nameDraft, setNameDraft] = useState(null);
  const [phoneDraft, setPhoneDraft] = useState(null);
  const [savingDetails, setSavingDetails] = useState(false);

  const nameInput = nameDraft !== null ? nameDraft : (displayName === 'Guest' ? '' : displayName);
  const phoneInput = phoneDraft !== null ? phoneDraft : savedPhone;

  const storeName = store?.branch || store?.name || 'CeeKay Emporium';
  const businessTitle = store?.name || 'CeeKay Emporium';
  const branchLabel = store?.branch || 'Main Kitchen';
  const points = profile?.loyalty_points || 0;
  const nextReward = 5;
  const progress = Math.min((points / nextReward) * 100, 100);
  const initial = displayName.charAt(0).toUpperCase();

  const handleToggle = (key) => {
    haptics.light();
    if ((key === 'sound' && !prefs.sound) || (key !== 'sound' && prefs.sound)) playPop();
    togglePref(key);
  };

  const handlePushToggle = () => {
    haptics.light();
    if (isSubscribed) {
      unsubscribe();
    } else {
      subscribe();
    }
  };

  const handleOpenEdit = () => {
    setNameDraft(displayName === 'Guest' ? '' : displayName);
    setPhoneDraft(savedPhone);
    setEditingDetails(v => !v);
  };

  const handleSaveDetails = async (e) => {
    e.preventDefault();
    setSavingDetails(true);
    await saveCustomerDetails({ name: nameInput, phone: phoneInput });
    setSavingDetails(false);
    setEditingDetails(false);
    setNameDraft(null);
    setPhoneDraft(null);
    if (prefs.sound) playSuccess();
    haptics.success();
  };

  return (
    <div style={{ paddingBottom: '120px', background: 'var(--ck-cream)', minHeight: '100dvh' }}>

      <div style={{ padding: '20px 20px 12px' }}>
        <div style={{ fontSize: '12px', fontWeight: 800, color: 'var(--ck-ink-soft)', letterSpacing: '0.05em', marginBottom: '10px', paddingLeft: '4px' }}>
          BUSINESS PROFILE
        </div>
        <div style={{ background: 'white', borderRadius: '24px', padding: '18px 20px', boxShadow: '0 4px 20px rgba(0,0,0,0.03)', border: '1px solid var(--ck-border)', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={{ width: '44px', height: '44px', borderRadius: '14px', background: 'var(--ck-cream)', color: 'var(--ck-brand-deep)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <Store size={22} />
              </div>
              <div>
                <h3 style={{ margin: 0, fontSize: '17px', fontFamily: 'var(--ck-font-serif)', color: 'var(--ck-ink)' }}>
                  {businessTitle}
                </h3>
                <p style={{ margin: '2px 0 0', fontSize: '12px', color: 'var(--ck-ink-soft)', fontWeight: 600 }}>
                  Branch: {branchLabel}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => { haptics.light(); openGoogleMaps(store); }}
              style={{
                background: 'var(--ck-cream)',
                color: 'var(--ck-brand-deep)',
                border: '1px solid var(--ck-border)',
                borderRadius: '999px',
                padding: '7px 12px',
                fontSize: '11px',
                fontWeight: 800,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                flexShrink: 0,
              }}
            >
              <MapPin size={12} /> Directions
            </button>
          </div>

          <div
            style={{
              background: '#fffbeb',
              border: '1px solid #fde68a',
              borderRadius: '14px',
              padding: '10px 12px',
              display: 'flex',
              alignItems: 'flex-start',
              gap: '8px',
            }}
          >
            <Hammer size={15} color="#b45309" style={{ marginTop: '2px', flexShrink: 0 }} />
            <div style={{ fontSize: '11px', lineHeight: 1.45, color: '#78350f' }}>
              <strong>Under Construction Notice:</strong> Menu browsing, cart checkout, and live order tracking are active—while full business directory & loyalty perks are still being rolled out.
            </div>
          </div>
        </div>
      </div>

      <div style={{ padding: '12px 20px 16px' }}>
        {!user ? (
          <motion.div
            whileTap={{ scale: 0.98 }}
            onClick={() => { haptics.light(); setAuthOpen(true); }}
            style={{ background: 'linear-gradient(135deg, var(--ck-brand-deep), #1e5f9c)', borderRadius: '24px', padding: '24px', display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '16px', boxShadow: '0 12px 30px rgba(15, 46, 74, 0.25)', cursor: 'pointer', color: 'white', position: 'relative', overflow: 'hidden' }}
          >
            <div style={{ position: 'absolute', top: '-30px', right: '-30px', width: '140px', height: '140px', background: 'rgba(255,255,255,0.1)', borderRadius: '50%' }} />
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px', position: 'relative', zIndex: 1 }}>
              <div style={{ width: '64px', height: '64px', borderRadius: '50%', background: 'rgba(255,255,255,0.15)', border: '2px solid rgba(255,255,255,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <User size={32} color="white" />
              </div>
              <div>
                <h2 style={{ fontFamily: 'var(--ck-font-serif)', fontSize: '24px', margin: '0 0 4px', color: 'white' }}>Join Kota Rewards</h2>
                <p style={{ margin: 0, fontSize: '14px', color: 'rgba(255,255,255,0.8)' }}>Sign in to earn free food & auto-fill checkout.</p>
              </div>
            </div>
            <button style={{ width: '100%', background: 'var(--ck-warm)', color: 'var(--ck-charcoal)', border: 'none', padding: '16px', borderRadius: '16px', fontWeight: 800, fontSize: '15px', marginTop: '8px', zIndex: 1, boxShadow: '0 4px 12px rgba(0,0,0,0.15)' }}>
              Sign In / Create Account
            </button>
          </motion.div>
        ) : (
          <div style={{ background: 'white', borderRadius: '24px', padding: '20px', boxShadow: '0 4px 20px rgba(0,0,0,0.03)', border: '1px solid var(--ck-border)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
              <div style={{ width: '60px', height: '60px', borderRadius: '50%', background: 'linear-gradient(135deg, var(--ck-brand), var(--ck-brand-deep))', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '24px', fontWeight: 800, fontFamily: 'var(--ck-font-serif)', boxShadow: '0 4px 12px rgba(15,46,74,0.2)', flexShrink: 0 }}>
                {initial}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <h2 style={{ fontFamily: 'var(--ck-font-serif)', fontSize: '20px', margin: '0 0 2px', color: 'var(--ck-ink)' }}>
                  {displayName}
                </h2>
                <p style={{ margin: 0, fontSize: '12px', color: 'var(--ck-ink-soft)', overflow: 'hidden', textOverflow: 'ellipsis' }}>{user.email}</p>
                <p style={{ margin: '4px 0 0', fontSize: '12px', fontWeight: 600, color: savedPhone ? 'var(--ck-ink)' : 'var(--ck-brand-deep)' }}>
                  {savedPhone ? `Phone: ${savedPhone}` : 'Add phone number for faster pickup'}
                </p>
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button onClick={handleOpenEdit} aria-label="Edit profile" style={{ background: 'var(--ck-cream)', border: '1px solid var(--ck-border)', color: 'var(--ck-ink)', padding: '10px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
                  <Pencil size={16} />
                </button>
                <button onClick={signOut} aria-label="Sign out" style={{ background: 'rgba(229, 57, 53, 0.1)', border: 'none', color: '#E53935', padding: '10px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
                  <LogOut size={16} />
                </button>
              </div>
            </div>

            {editingDetails && (
              <form onSubmit={handleSaveDetails} style={{ marginTop: '16px', paddingTop: '16px', borderTop: '1px solid var(--ck-border)', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: 'var(--ck-ink-soft)', marginBottom: '6px' }}>Display Name</label>
                  <input value={nameInput} onChange={e => setNameDraft(e.target.value)} placeholder="Your full name" style={{ width: '100%', padding: '12px 14px', borderRadius: '12px', border: '1px solid var(--ck-border)', fontSize: '14px' }} />
                </div>
                <div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 700, color: 'var(--ck-ink-soft)', marginBottom: '6px' }}><Phone size={13} /> Phone Number</label>
                  <input type="tel" value={phoneInput} onChange={e => setPhoneDraft(e.target.value)} placeholder="082 123 4567" style={{ width: '100%', padding: '12px 14px', borderRadius: '12px', border: '1px solid var(--ck-border)', fontSize: '14px' }} />
                </div>
                <button type="submit" disabled={savingDetails} style={{ width: '100%', padding: '12px', background: 'var(--ck-brand-deep)', color: 'white', border: 'none', borderRadius: '12px', fontWeight: 700, fontSize: '14px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', cursor: 'pointer' }}>
                  <Check size={16} /> {savingDetails ? 'Saving...' : 'Save Contact Details'}
                </button>
              </form>
            )}
          </div>
        )}
      </div>

      {user && (
        <div style={{ padding: '0 20px 24px' }}>
          <div style={{ background: 'linear-gradient(135deg, #D4AF37, #AA7C11)', borderRadius: '24px', padding: '24px', color: 'white', boxShadow: '0 12px 30px rgba(170, 124, 17, 0.25)', position: 'relative', overflow: 'hidden' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', position: 'relative', zIndex: 1 }}>
              <h3 style={{ fontFamily: 'var(--ck-font-serif)', fontSize: '22px', margin: 0 }}>Kota Rewards</h3>
              <Sparkles size={24} color="rgba(255,255,255,0.9)" />
            </div>
            <p style={{ margin: '0 0 16px', fontSize: '14px', color: 'rgba(255,255,255,0.9)', position: 'relative', zIndex: 1 }}>You have <strong>{points}</strong> points.</p>

            <div style={{ width: '100%', height: '8px', background: 'rgba(255,255,255,0.2)', borderRadius: '4px', marginBottom: '16px', overflow: 'hidden', position: 'relative', zIndex: 1 }}>
              <motion.div initial={{ width: 0 }} animate={{ width: `${progress}%` }} transition={{ duration: 1, ease: 'easeOut' }} style={{ height: '100%', background: 'white', borderRadius: '4px' }} />
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'relative', zIndex: 1 }}>
              <span style={{ fontSize: '13px', fontWeight: 600 }}>{nextReward - points} more to a free Kota!</span>
              <button disabled={points < nextReward} style={{ background: points >= nextReward ? 'white' : 'rgba(255,255,255,0.3)', color: points >= nextReward ? '#AA7C11' : 'white', padding: '8px 16px', borderRadius: '99px', fontWeight: 800, border: 'none', opacity: points >= nextReward ? 1 : 0.7 }}>
                {points >= nextReward ? 'Claim Free Kota' : 'Keep Eating'}
              </button>
            </div>
          </div>
        </div>
      )}

      <div style={{ padding: '0 20px 24px' }}>
        <div style={{ fontSize: '12px', fontWeight: 800, color: 'var(--ck-ink-soft)', letterSpacing: '0.05em', marginBottom: '12px', paddingLeft: '4px' }}>PREFERENCES</div>
        <div style={{ background: 'white', borderRadius: '24px', overflow: 'hidden', boxShadow: '0 4px 20px rgba(0,0,0,0.03)', border: '1px solid var(--ck-border)' }}>

          {user && (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 20px', borderBottom: '1px solid var(--ck-border)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div style={{ padding: '10px', background: 'var(--ck-cream)', borderRadius: '12px', color: 'var(--ck-brand-deep)' }}><Bell size={18} /></div>
                <div>
                  <div style={{ fontWeight: 600, fontSize: '15px', color: 'var(--ck-ink)' }}>Push Notifications</div>
                  <div style={{ fontSize: '12px', color: 'var(--ck-ink-soft)' }}>Get alerted when food is ready</div>
                </div>
              </div>
              <Toggle isOn={isSubscribed} onToggle={handlePushToggle} disabled={pushLoading} />
            </div>
          )}

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 20px', borderBottom: '1px solid var(--ck-border)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={{ padding: '10px', background: 'var(--ck-cream)', borderRadius: '12px', color: 'var(--ck-brand-deep)' }}><Volume2 size={18} /></div>
              <div><div style={{ fontWeight: 600, fontSize: '15px', color: 'var(--ck-ink)' }}>Sound Effects</div></div>
            </div>
            <Toggle isOn={prefs.sound} onToggle={() => handleToggle('sound')} />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 20px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={{ padding: '10px', background: 'var(--ck-cream)', borderRadius: '12px', color: 'var(--ck-brand-deep)' }}><Zap size={18} /></div>
              <div><div style={{ fontWeight: 600, fontSize: '15px', color: 'var(--ck-ink)' }}>Animations</div></div>
            </div>
            <Toggle isOn={prefs.animations !== false} onToggle={() => handleToggle('animations')} />
          </div>

        </div>
      </div>

      <div style={{ padding: '0 20px' }}>
        <div style={{ fontSize: '12px', fontWeight: 800, color: 'var(--ck-ink-soft)', letterSpacing: '0.05em', marginBottom: '12px', paddingLeft: '4px' }}>ABOUT</div>
        <div style={{ background: 'white', borderRadius: '24px', overflow: 'hidden', boxShadow: '0 4px 20px rgba(0,0,0,0.03)', border: '1px solid var(--ck-border)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 20px', borderBottom: '1px solid var(--ck-border)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={{ padding: '10px', background: 'var(--ck-cream)', borderRadius: '12px', color: 'var(--ck-ink-soft)' }}><Info size={18} /></div>
              <div style={{ fontWeight: 600, fontSize: '15px', color: 'var(--ck-ink)' }}>App Version</div>
            </div>
            <div style={{ fontSize: '14px', color: 'var(--ck-ink-soft)', fontWeight: 500 }}>{typeof __APP_VERSION__ !== "undefined" ? __APP_VERSION__ : "1.4.0"}</div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 20px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={{ padding: '10px', background: 'var(--ck-cream)', borderRadius: '12px', color: 'var(--ck-ink-soft)' }}><Shield size={18} /></div>
              <div style={{ fontWeight: 600, fontSize: '15px', color: 'var(--ck-ink)' }}>Store</div>
            </div>
            <div style={{ fontSize: '14px', color: 'var(--ck-ink-soft)', fontWeight: 500 }}>{storeName}</div>
          </div>
        </div>
      </div>

      <AuthModal isOpen={authOpen} onClose={() => setAuthOpen(false)} />
    </div>
  );
}
