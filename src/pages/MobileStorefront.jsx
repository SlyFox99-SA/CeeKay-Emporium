/* eslint-disable react-hooks/set-state-in-effect */
import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { ShoppingBag, Home, ReceiptText, User, Plus, Share2, MapPin, Flame, Bell, CheckCheck } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useStore } from '../context/StoreContext';
import { useAuth } from '../context/AuthContext';
import { useHaptics } from '../hooks/useHaptics';
import { getMenu, subscribeToMenu } from '../services/menuService';
import { useSilentPolling } from '../hooks/useSilentPolling';
import { flyToCart } from '../lib/flyToCart';
import { playPop } from '../lib/chime';
import { usePrefs } from '../context/PreferencesContext';
import { openGoogleMaps } from '../lib/mapsUtils';
import { ensureNativeNotificationPermission } from '../lib/nativeNotifications';

import ItemImage from '../components/ItemImage';
import MobileCartSidebar from '../components/mobile/MobileCartSidebar';
import MobileItemModal from '../components/mobile/MobileItemModal';
import MobileOrders from '../components/MobileOrders';
import MobileProfile from '../components/MobileProfile';
import MobileSkeleton from '../components/MobileSkeleton';
import MobileWelcomeBack from '../components/MobileWelcomeBack';
import CKMark from '../components/CKMark';
import NetworkStatus from '../components/NetworkStatus';
import ActiveOrderBar, { readStoredAlerts, writeStoredAlerts } from '../components/mobile/ActiveOrderBar';
import ErrorState from '../components/mobile/ErrorState';
import PullToRefresh from '../components/mobile/PullToRefresh';
import Toast from '../components/mobile/Toast';
import GuestModeBanner from '../components/mobile/GuestModeBanner';
import BuildNoticeBanner from '../components/mobile/BuildNoticeBanner';

const CATEGORY_TITLES = {
  kotas: 'Signature Kotas',
  drinks: 'Cold Drinks',
  sides: 'Sides & Extras',
  desserts: 'Sweet Finishes'
};

const VIBE_FILTERS = [
  { id: 'all', label: 'All Menu' },
  { id: 'popular', label: 'Crowd Favorites' },
  { id: 'loaded', label: 'Hearty & Loaded' },
  { id: 'refresh', label: 'Drinks & Sides' },
];

const TABS = ['menu', 'orders', 'profile'];

const slideVariants = {
  enter: (direction) => ({ x: direction > 0 ? '100%' : '-100%', opacity: 0 }),
  center: { zIndex: 1, x: 0, opacity: 1 },
  exit: (direction) => ({ zIndex: 0, x: direction < 0 ? '100%' : '-100%', opacity: 0 })
};

const containerVariants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.1, delayChildren: 0.08 }}
};

const cardVariants = {
  hidden: { opacity: 0, y: 40, scale: 0.94 },
  show: { opacity: 1, y: 0, scale: 1, transition: { type: "spring", stiffness: 170, damping: 22 } }
};

function getPersonalSeed(userId) {
  const raw = userId || (() => {
    try {
      let sid = sessionStorage.getItem('ck_vibe_seed');
      if (!sid) {
        sid = String(Math.floor(Math.random() * 9999) + 1);
        sessionStorage.setItem('ck_vibe_seed', sid);
      }
      return sid;
    } catch {
      return '7';
    }
  })();
  return String(raw).split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
}

export default function MobileStorefront() {
  const [activeTab, setActiveTab] = useState('menu');
  const [vibeFilter, setVibeFilter] = useState('all');
  const [[pageIndex, direction], setPageIndex] = useState([0, 0]);

  const [cartOpen, setCartOpen] = useState(false);
  const [modalItem, setModalItem] = useState(null);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [alerts, setAlerts] = useState(() => readStoredAlerts());
  const [alertsEnabled, setAlertsEnabled] = useState(
    () => typeof Notification !== 'undefined' && Notification.permission === 'granted'
  );
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState('');
  const [error, setError] = useState(null);

  const [menu, setMenu] = useState({});

  const navigate = useNavigate();
  const { addToCart, count } = useCart();
  const { store } = useStore();
  const { user } = useAuth();
  const { prefs } = usePrefs();
  const haptics = useHaptics();

  const personalSeed = useMemo(() => getPersonalSeed(user?.id), [user?.id]);
  const unreadAlertsCount = useMemo(() => alerts.filter((a) => a.unread).length, [alerts]);

  useEffect(() => {
    const syncAlerts = () => setAlerts(readStoredAlerts());
    window.addEventListener('ceekay_alerts_updated', syncAlerts);
    return () => window.removeEventListener('ceekay_alerts_updated', syncAlerts);
  }, []);

  useEffect(() => {
    const handleHardwareBack = (e) => {
      if (alertsOpen) {
        setAlertsOpen(false);
        e.preventDefault();
        return;
      }
      if (modalItem) {
        setModalItem(null);
        e.preventDefault();
        return;
      }
      if (cartOpen) {
        setCartOpen(false);
        e.preventDefault();
        return;
      }
      if (activeTab !== 'menu') {
        setPageIndex([0, -1]);
        setActiveTab('menu');
        e.preventDefault();
      }
    };
    window.addEventListener('ceekay_android_back', handleHardwareBack);
    return () => window.removeEventListener('ceekay_android_back', handleHardwareBack);
  }, [alertsOpen, modalItem, cartOpen, activeTab]);

  useEffect(() => {
    if (cartOpen || modalItem) document.body.style.overflow = 'hidden';
    else document.body.style.overflow = 'unset';
    return () => { document.body.style.overflow = 'unset'; };
  }, [cartOpen, modalItem]);

  const reloadData = async () => {
    setError(null);
    setLoading(true);
    try {
      const data = await getMenu();
      setMenu(data);
    } catch (err) {
      console.error("Failed to load menu:", err);
      setError(err);
    } finally {
      setLoading(false);
      window.dispatchEvent(new Event('app_ready'));
    }
  };

  useEffect(() => { reloadData(); }, []);

  useEffect(() => {
    const unsubscribe = subscribeToMenu((newMenu) => setMenu(newMenu));
    return () => unsubscribe();
  }, []);

  useSilentPolling(async () => {
    try {
      const data = await getMenu();
      setMenu(data);
    } catch { /* ignore */ }
  }, 45000);

  const handleModalConfirm = (item, options) => {
    addToCart(item, options);
    setModalItem(null);
  };

  const handleTabChange = (tab) => {
    if (activeTab === tab) return;
    const newIndex = TABS.indexOf(tab);
    const currentIndex = TABS.indexOf(activeTab);
    const dir = newIndex > currentIndex ? 1 : -1;
    setPageIndex([newIndex, dir]);
    haptics.light();
    setActiveTab(tab);
  };

  const handleShare = async () => {
    haptics.light();
    if (navigator.share) {
      try {
        await navigator.share({ title: 'CeeKay Emporium', text: 'Order the best kotas in Benoni!', url: window.location.origin });
      } catch { /* ignore */ }
    } else {
      navigator.clipboard.writeText(window.location.origin);
      setToast('Link copied!');
      setTimeout(() => setToast(''), 3000);
    }
  };

  const handleEnablePhoneAlerts = async () => {
    haptics.medium();
    const granted = await ensureNativeNotificationPermission();
    setAlertsEnabled(granted);
    setToast(granted ? 'Order notifications enabled!' : 'Notifications blocked in device settings');
    setTimeout(() => setToast(''), 3000);
  };

  const handleMarkAllAlertsRead = () => {
    haptics.light();
    const next = alerts.map((a) => ({ ...a, unread: false }));
    setAlerts(next);
    writeStoredAlerts(next);
  };

  const handleOpenAlert = (alertItem) => {
    haptics.light();
    const next = alerts.map((a) => (a.id === alertItem.id ? { ...a, unread: false } : a));
    setAlerts(next);
    writeStoredAlerts(next);
    setAlertsOpen(false);
    if (alertItem.orderId) {
      navigate(`/order/${alertItem.orderId}`);
    }
  };

  const orderedCategories = useMemo(() => {
    const entries = Object.entries(menu || {}).filter(([, items]) => Array.isArray(items) && items.length > 0);
    if (personalSeed % 3 === 1 && entries.length > 1) {
      const drinksIdx = entries.findIndex(([key]) => key === 'drinks');
      if (drinksIdx > 1) {
        const [drinksEntry] = entries.splice(drinksIdx, 1);
        entries.splice(1, 0, drinksEntry);
      }
    }
    return entries;
  }, [menu, personalSeed]);

  return (
    <div className="mobile-app-shell" style={{ overflow: 'hidden', position: 'relative' }}>
      <motion.div
        animate={{ y: [0, -15, 0], scale: [1, 1.05, 1], rotate: [0, 2, 0] }}
        transition={{ duration: 12, repeat: Infinity, ease: "easeInOut" }}
        className="ck-m-3d-bg"
        style={{ position: 'absolute', top: 0, left: '50%', transform: 'translateX(-50%)', zIndex: 0 }}
      />

      <NetworkStatus />

      <header className="mobile-topbar" style={{ position: 'relative', zIndex: 30 }}>
        <div className="mobile-brand">
          <CKMark size={26} />
          <span>CeeKay</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button
            onClick={() => { haptics.light(); openGoogleMaps(store); }}
            style={{ display: 'flex', alignItems: 'center', gap: '4px', background: 'var(--ck-cream)', padding: '6px 12px', borderRadius: '99px', fontSize: '12px', fontWeight: 700, color: 'var(--ck-brand-deep)', border: 'none', cursor: 'pointer' }}
          >
            <MapPin size={12} /> {store?.branch || 'Locate Us'}
          </button>

          <button
            type="button"
            aria-label="Order notifications"
            onClick={() => {
              haptics.light();
              setAlertsOpen((prev) => !prev);
            }}
            style={{
              position: 'relative',
              background: alertsOpen ? 'var(--ck-cream)' : 'transparent',
              border: 'none',
              borderRadius: '999px',
              color: 'var(--ck-brand-deep)',
              padding: 8,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Bell size={20} />
            {unreadAlertsCount > 0 && (
              <span
                style={{
                  position: 'absolute',
                  top: 3,
                  right: 3,
                  minWidth: 16,
                  height: 16,
                  padding: '0 4px',
                  borderRadius: '999px',
                  background: 'var(--ck-action)',
                  color: 'white',
                  fontSize: '10px',
                  fontWeight: 800,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  border: '1.5px solid white',
                }}
              >
                {unreadAlertsCount > 9 ? '9+' : unreadAlertsCount}
              </span>
            )}
          </button>

          <button onClick={handleShare} style={{ background: 'transparent', border: 'none', color: 'var(--ck-brand-deep)', padding: 8 }}><Share2 size={20} /></button>
        </div>

        <AnimatePresence>
          {alertsOpen && (
            <motion.div
              initial={{ opacity: 0, y: -10, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.97 }}
              transition={{ duration: 0.18 }}
              style={{
                position: 'absolute',
                top: 'calc(100% + 8px)',
                right: 12,
                left: 12,
                background: 'white',
                borderRadius: 18,
                boxShadow: '0 18px 45px rgba(15, 46, 74, 0.18)',
                border: '1px solid rgba(15, 46, 74, 0.08)',
                padding: 14,
                zIndex: 60,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                <span style={{ fontSize: 14, fontWeight: 800, color: 'var(--ck-brand-deep)' }}>
                  Order Alerts
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  {!alertsEnabled && (
                    <button
                      type="button"
                      onClick={handleEnablePhoneAlerts}
                      style={{
                        background: 'var(--ck-brand-deep)',
                        color: 'white',
                        border: 'none',
                        borderRadius: 999,
                        padding: '5px 10px',
                        fontSize: 11,
                        fontWeight: 700,
                      }}
                    >
                      Enable Phone Alerts
                    </button>
                  )}
                  {unreadAlertsCount > 0 && (
                    <button
                      type="button"
                      onClick={handleMarkAllAlertsRead}
                      style={{
                        background: 'var(--ck-cream)',
                        color: 'var(--ck-brand-deep)',
                        border: 'none',
                        borderRadius: 999,
                        padding: '5px 9px',
                        fontSize: 11,
                        fontWeight: 700,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                      }}
                    >
                      <CheckCheck size={13} /> Read all
                    </button>
                  )}
                </div>
              </div>

              {alerts.length === 0 ? (
                <div style={{ padding: '18px 8px', textAlign: 'center', color: '#64748b', fontSize: 12 }}>
                  No order alerts yet. Live kitchen status updates will appear here.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 240, overflowY: 'auto' }}>
                  {alerts.slice(0, 8).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleOpenAlert(item)}
                      style={{
                        textAlign: 'left',
                        background: item.unread ? 'rgba(15, 46, 74, 0.05)' : '#f8fafc',
                        border: item.unread ? '1px solid rgba(15, 46, 74, 0.14)' : '1px solid transparent',
                        borderRadius: 12,
                        padding: '10px 12px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 3,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                        <span style={{ fontSize: 12, fontWeight: 800, color: 'var(--ck-brand-deep)' }}>{item.title}</span>
                        {item.unread && (
                          <span style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--ck-action)', flexShrink: 0 }} />
                        )}
                      </div>
                      <span style={{ fontSize: 11, color: '#475569' }}>{item.body}</span>
                    </button>
                  ))}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <GuestModeBanner />
      <BuildNoticeBanner />

      <div className="m-main-content" style={{ position: 'relative', zIndex: 10 }}>
        <PullToRefresh onRefresh={reloadData}>
          <AnimatePresence initial={false} custom={direction} mode="wait">
            {activeTab === 'menu' && (
              <motion.div
                key="menu" custom={direction} variants={slideVariants} initial="enter" animate="center" exit="exit"
                transition={{ x: { type: "spring", stiffness: 300, damping: 30 }, opacity: { duration: 0.2 } }}
              >
                {loading ? <MobileSkeleton /> : error ? <ErrorState onRetry={reloadData} /> : (
                  <div className="mobile-menu-view">
                    <MobileWelcomeBack />

                    <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', padding: '0 16px 18px', scrollbarWidth: 'none' }}>
                      {VIBE_FILTERS.map((vf) => {
                        const active = vibeFilter === vf.id;
                        return (
                          <button
                            key={vf.id}
                            type="button"
                            onClick={() => { haptics.light(); setVibeFilter(vf.id); }}
                            style={{
                              padding: '8px 14px',
                              borderRadius: '99px',
                              border: active ? '1.5px solid var(--ck-brand-deep)' : '1px solid var(--ck-border)',
                              background: active ? 'var(--ck-brand-deep)' : 'white',
                              color: active ? 'white' : 'var(--ck-ink)',
                              fontSize: '12px',
                              fontWeight: 700,
                              whiteSpace: 'nowrap',
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '5px',
                            }}
                          >
                            {vf.id === 'popular' && <Flame size={13} />}
                            {vf.label}
                          </button>
                        );
                      })}
                    </div>

                    {orderedCategories.map(([categoryKey, rawItems]) => {
                      const items = rawItems.filter((item) => {
                        if (vibeFilter === 'popular') return Boolean(item.popular);
                        if (vibeFilter === 'loaded') return categoryKey === 'kotas' || Number(item.price) >= 55;
                        if (vibeFilter === 'refresh') return categoryKey === 'drinks' || categoryKey === 'sides';
                        return true;
                      });

                      if (!items.length) return null;

                      const rotatedItems = items.length > 2 && personalSeed % 2 === 1
                        ? [...items.slice(1), items[0]]
                        : items;

                      const title = CATEGORY_TITLES[categoryKey] || (categoryKey.charAt(0).toUpperCase() + categoryKey.slice(1));

                      return (
                        <div key={categoryKey} style={{ marginBottom: '36px' }}>
                          <div className="mobile-category-header">
                            <h2 className="mobile-section-title">{title}</h2>
                          </div>

                          <motion.div className="premium-food-grid" variants={containerVariants} initial="hidden" animate="show">
                            {rotatedItems.map((item) => {
                              const isSoldOut = item.available === false;
                              const imageUrl = item.image;
                              return (
                                <motion.div
                                  key={item.id} variants={cardVariants} whileHover={{ scale: 1.02 }} whileTap={!isSoldOut ? { scale: 0.96 } : {}}
                                  className={`premium-food-card ${isSoldOut ? 'sold-out' : ''}`}
                                  onClick={() => { if (!isSoldOut) { haptics.medium(); setModalItem(item); } }}
                                >
                                  <div className="premium-food-img">
                                    <ItemImage src={imageUrl} alt={item.name} />
                                    {isSoldOut && <div className="sold-out-overlay">Sold Out</div>}
                                    {item.popular && <div className="premium-food-badge">Craving Pick</div>}
                                  </div>

                                  <div className="premium-food-body">
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                      <h3 className="premium-food-name">{item.name}</h3>
                                      <span className="premium-food-price">R {item.price}</span>
                                    </div>
                                    <p className="premium-food-desc">{item.desc}</p>
                                  </div>

                                  {!isSoldOut && (
                                    <motion.button
                                      whileTap={{ scale: 0.6 }} className="premium-add-btn"
                                      onClick={(e) => {
                                        e.stopPropagation(); addToCart(item, { qty: 1 }); haptics.heavy();
                                        if (prefs.sound) playPop();
                                        flyToCart(e, item.image);
                                      }}
                                    >
                                      <Plus size={20} strokeWidth={3} />
                                    </motion.button>
                                  )}
                                </motion.div>
                              );
                            })}
                          </motion.div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </motion.div>
            )}

            {activeTab === 'orders' && (
              <motion.div key="orders" custom={direction} variants={slideVariants} initial="enter" animate="center" exit="exit" transition={{ x: { type: "spring", stiffness: 300, damping: 30 }, opacity: { duration: 0.2 } }}>
                <MobileOrders />
              </motion.div>
            )}

            {activeTab === 'profile' && (
              <motion.div key="profile" custom={direction} variants={slideVariants} initial="enter" animate="center" exit="exit" transition={{ x: { type: "spring", stiffness: 300, damping: 30 }, opacity: { duration: 0.2 } }}>
                <MobileProfile />
              </motion.div>
            )}
          </AnimatePresence>
        </PullToRefresh>
      </div>

      <ActiveOrderBar />

      <nav className="mobile-bottom-nav" style={{ position: 'fixed', bottom: 0, left: 0, right: 0, height: 'calc(72px + env(safe-area-inset-bottom))', background: 'rgba(255, 255, 255, 0.90)', backdropFilter: 'blur(24px)', WebkitBackdropFilter: 'blur(24px)', borderTop: '1px solid rgba(0,0,0,0.06)', display: 'flex', alignItems: 'center', justifyContent: 'space-around', paddingBottom: 'env(safe-area-inset-bottom)', zIndex: 100, boxShadow: '0 -10px 40px rgba(0,0,0,0.05)' }}>
        {[
          { id: 'menu', label: 'Menu', icon: Home },
          { id: 'orders', label: 'Orders', icon: ReceiptText },
          { id: 'profile', label: 'Profile', icon: User }
        ].map((tab) => {
          const isActive = activeTab === tab.id;
          const Icon = tab.icon;
          return (
            <motion.button
              key={tab.id}
              whileTap={{ scale: 0.9 }}
              onClick={() => handleTabChange(tab.id)}
              style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: 'transparent', border: 'none', flex: 1, height: '100%', cursor: 'pointer', color: isActive ? 'var(--ck-brand-deep)' : '#999', transition: 'color 0.2s ease', paddingTop: '12px' }}
            >
              {isActive && (
                <motion.div
                  layoutId="nav-pill"
                  style={{ position: 'absolute', top: '12px', width: '52px', height: '32px', background: 'var(--ck-cream)', borderRadius: '16px', zIndex: -1 }}
                  transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                />
              )}
              <Icon size={22} strokeWidth={isActive ? 2.5 : 2} style={{ zIndex: 1 }} />
              <span style={{ fontSize: '10px', fontWeight: isActive ? 800 : 600, zIndex: 1, marginTop: '4px' }}>{tab.label}</span>
            </motion.button>
          );
        })}

        <motion.button
          whileTap={{ scale: 0.9 }}
          onClick={() => { setCartOpen(true); haptics.light(); }}
          style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: 'transparent', border: 'none', flex: 1, height: '100%', cursor: 'pointer', color: '#999', paddingTop: '12px' }}
        >
          <div style={{ position: 'relative', display: 'flex' }}>
            <ShoppingBag size={22} strokeWidth={2} />
            {count > 0 && (
              <motion.span
                key={count} initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 500, damping: 15 }}
                style={{ position: 'absolute', top: '-6px', right: '-10px', background: 'var(--ck-action)', color: 'white', fontSize: '10px', fontWeight: 800, minWidth: '18px', height: '18px', borderRadius: '9px', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '2px solid white' }}
              >
                {count}
              </motion.span>
            )}
          </div>
          <span style={{ fontSize: '10px', fontWeight: 600, marginTop: '4px' }}>Cart</span>
        </motion.button>
      </nav>

      <AnimatePresence>
        {cartOpen && <MobileCartSidebar open={cartOpen} onClose={() => setCartOpen(false)} onToast={setToast} />}
        {modalItem && <MobileItemModal item={modalItem} onClose={() => setModalItem(null)} onConfirm={handleModalConfirm} />}
      </AnimatePresence>

      <Toast message={toast} onClose={() => setToast('')} />
    </div>
  );
}
