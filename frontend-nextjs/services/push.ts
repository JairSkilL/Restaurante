import { request } from './api';
import { getPrefs } from './prefs';

const urlBase64ToUint8Array = (base64: string) => {
  const padded = (base64 + '='.repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(padded);
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};

export const pushSupported = () =>
  typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

export async function currentSubscription() {
  if (!pushSupported()) return null;
  const registration = await navigator.serviceWorker.ready;
  return registration.pushManager.getSubscription();
}

// Pide permiso, crea la PushSubscription y la guarda en el backend (con las preferencias del dispositivo)
export async function enablePush(token: string): Promise<'ok' | 'denied' | 'unavailable'> {
  if (!pushSupported()) return 'unavailable';
  const config = await request<{ enabled: boolean; publicKey: string }>('/push/public-key');
  if (!config.enabled) return 'unavailable';

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return 'denied';

  const registration = await navigator.serviceWorker.ready;
  const subscription =
    (await registration.pushManager.getSubscription()) ??
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(config.publicKey),
    }));
  await request('/push/subscribe', {
    method: 'POST',
    token,
    body: JSON.stringify({ ...subscription.toJSON(), ...getPrefs() }),
  });
  return 'ok';
}

export async function disablePush(token: string) {
  const subscription = await currentSubscription();
  if (!subscription) return;
  await request('/push/unsubscribe', { method: 'POST', token, body: JSON.stringify({ endpoint: subscription.endpoint }) }).catch(() => undefined);
  await subscription.unsubscribe();
}

// Guarda en el servidor si este dispositivo debe sonar y vibrar con las notificaciones
export async function savePushPrefs(token: string) {
  const subscription = await currentSubscription();
  if (!subscription) return;
  await request('/push/preferences', {
    method: 'PATCH',
    token,
    body: JSON.stringify({ endpoint: subscription.endpoint, ...getPrefs() }),
  });
}

export const sendTestPush = (token: string) =>
  request<{ sent: boolean; reason?: string }>('/push/test', { method: 'POST', token, body: '{}' });
