import { useState } from 'react';
import { Hammer, CheckCircle2, X } from 'lucide-react';
import { useHaptics } from '../../hooks/useHaptics';

const NOTICE_DISMISSED_KEY = 'ceekay_wip_notice_dismissed_v1';

export default function BuildNoticeBanner() {
  const haptics = useHaptics();
  const [dismissed, setDismissed] = useState(() => {
    try {
      return sessionStorage.getItem(NOTICE_DISMISSED_KEY) === 'true';
    } catch {
      return false;
    }
  });

  if (dismissed) return null;

  const handleDismiss = () => {
    haptics.light();
    setDismissed(true);
    try {
      sessionStorage.setItem(NOTICE_DISMISSED_KEY, 'true');
    } catch {
      // Ignore storage errors
    }
  };

  return (
    <div
      style={{
        margin: '10px 16px 6px',
        padding: '12px 14px',
        borderRadius: '16px',
        background: 'linear-gradient(135deg, rgba(15, 46, 74, 0.96), rgba(30, 95, 156, 0.94))',
        color: 'white',
        boxShadow: '0 8px 24px rgba(15, 46, 74, 0.16)',
        border: '1px solid rgba(255, 255, 255, 0.14)',
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        gap: '10px',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
        <div
          style={{
            marginTop: '2px',
            background: 'rgba(212, 175, 55, 0.2)',
            border: '1px solid rgba(212, 175, 55, 0.45)',
            borderRadius: '10px',
            padding: '7px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <Hammer size={16} color="#F5D061" />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '12px', fontWeight: 800, letterSpacing: '0.02em' }}>
              Live Preview • Under Construction
            </span>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                fontSize: '10px',
                fontWeight: 700,
                background: 'rgba(34, 197, 94, 0.2)',
                color: '#86efac',
                padding: '2px 7px',
                borderRadius: '999px',
              }}
            >
              <CheckCircle2 size={11} /> Ordering & Tracking Active
            </span>
          </div>
          <p style={{ margin: 0, fontSize: '11px', lineHeight: 1.4, color: 'rgba(255, 255, 255, 0.84)' }}>
            Most features are working live, while business profile & rewards tools are still being refined.
          </p>
        </div>
      </div>

      <button
        type="button"
        aria-label="Dismiss build notice"
        onClick={handleDismiss}
        style={{
          background: 'rgba(255, 255, 255, 0.1)',
          border: 'none',
          borderRadius: '999px',
          color: 'rgba(255, 255, 255, 0.8)',
          padding: '5px',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        <X size={14} />
      </button>
    </div>
  );
}
