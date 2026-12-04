import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';

let permissionRequested = false;

export async function ensureNativeNotificationPermission() {
  if (typeof Capacitor !== 'undefined' && Capacitor.isNativePlatform()) {
    try {
      const current = await LocalNotifications.checkPermissions();
      if (current.display === 'granted') return true;
      if (!permissionRequested) {
        permissionRequested = true;
        const req = await LocalNotifications.requestPermissions();
        return req.display === 'granted';
      }
      return false;
    } catch {
      return false;
    }
  }

  if (typeof window !== 'undefined' && 'Notification' in window) {
    if (Notification.permission === 'granted') return true;
    if (!permissionRequested && Notification.permission === 'default') {
      permissionRequested = true;
      const res = await Notification.requestPermission();
      return res === 'granted';
    }
  }
  return false;
}

export async function fireOrderAlert({ title, body, orderId }) {
  const numericId = Math.abs(
    String(orderId || Date.now())
      .split('')
      .reduce((acc, ch) => ((acc << 5) - acc + ch.charCodeAt(0)) | 0, 0)
  ) % 2147483647 || Math.floor(Math.random() * 900000) + 100000;

  if (typeof Capacitor !== 'undefined' && Capacitor.isNativePlatform()) {
    try {
      const granted = await ensureNativeNotificationPermission();
      if (granted) {
        await LocalNotifications.schedule({
          notifications: [
            {
              id: numericId,
              title: title || 'CeeKay Emporium',
              body: body || 'Your order status has been updated.',
              extra: { orderId },
              schedule: { at: new Date(Date.now() + 200) },
            },
          ],
        });
        return;
      }
    } catch {
      // Fallback to browser notification if needed
    }
  }

  if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
    try {
      new Notification(title || 'CeeKay Emporium', { body });
    } catch {
      // Ignore unsupported environments
    }
  }
}
