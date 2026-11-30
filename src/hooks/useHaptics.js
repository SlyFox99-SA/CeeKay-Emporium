import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';

export function useHaptics() {
  const isNative = typeof Capacitor !== 'undefined' && Capacitor.isNativePlatform();

  const vibrateWeb = (pattern) => {
    try {
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        if (!navigator.userActivation || navigator.userActivation.hasBeenActive) {
          navigator.vibrate(pattern);
        }
      }
    } catch {
      // Silently ignore
    }
  };

  const impact = async (style, fallbackPattern) => {
    if (isNative) {
      try {
        await Haptics.impact({ style });
        return;
      } catch {
        // Fallback to web vibrate if needed
      }
    }
    vibrateWeb(fallbackPattern);
  };

  const notify = async (type, fallbackPattern) => {
    if (isNative) {
      try {
        await Haptics.notification({ type });
        return;
      } catch {
        // Fallback to web vibrate if needed
      }
    }
    vibrateWeb(fallbackPattern);
  };

  return {
    light: () => impact(ImpactStyle.Light, 10),
    medium: () => impact(ImpactStyle.Medium, 30),
    heavy: () => impact(ImpactStyle.Heavy, 60),
    success: () => notify(NotificationType.Success, [20, 50, 20]),
    error: () => notify(NotificationType.Error, [50, 50, 50, 50, 50]),
  };
}
