import { useEffect, useState } from 'react';

export function useDeviceTilt(enabled = false) {
  const [tilt, setTilt] = useState({ beta: 0, gamma: 0 });

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return;

    const handleOrientation = (event) => {
      const beta = typeof event.beta === 'number' ? Math.max(-35, Math.min(35, event.beta)) : 0;
      const gamma = typeof event.gamma === 'number' ? Math.max(-35, Math.min(35, event.gamma)) : 0;
      setTilt({ beta, gamma });
    };

    window.addEventListener('deviceorientation', handleOrientation, { passive: true });
    return () => window.removeEventListener('deviceorientation', handleOrientation);
  }, [enabled]);

  return tilt;
}
