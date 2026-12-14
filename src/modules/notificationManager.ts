import { getNativeLibraryPlugin } from '../native/androidBridge';
import { logOperation } from './securityManager';

export async function requestNotificationPermissionIfNeeded(): Promise<void> {
  try {
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
      await Notification.requestPermission().catch(() => undefined);
    }
  } catch {
    // Non-fatal in iframe/restricted environments
  }
}

export async function dispatchNotification(title: string, body: string): Promise<boolean> {
  try {
    const native = getNativeLibraryPlugin();
    if (native) {
      const res = await native.postLocalNotification({
        title,
        body,
        channelId: 'islamic_library_events',
      });
      await logOperation('NotificationManager', 'info', title, body);
      return res.posted;
    }

    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
      new Notification(title, { body });
      await logOperation('NotificationManager', 'info', title, body);
      return true;
    }
  } catch {
    // Non-fatal
  }
  await logOperation('NotificationManager', 'info', title, body);
  return false;
}
