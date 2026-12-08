import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiService } from './api.service';
import { getPrefs } from './alert.service';

const toKey = (base64: string) => {
  const padded = (base64 + '='.repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
};

// Notificaciones push de este dispositivo (barra de notificaciones del celular)
@Injectable({ providedIn: 'root' })
export class PushService {
  private api = inject(ApiService);

  get supported() {
    return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  }

  async current() {
    if (!this.supported) return null;
    return (await navigator.serviceWorker.ready).pushManager.getSubscription();
  }

  async enable(): Promise<'ok' | 'denied' | 'unavailable'> {
    if (!this.supported) return 'unavailable';
    const config = await firstValueFrom(this.api.pushPublicKey());
    if (!config.enabled) return 'unavailable';
    if ((await Notification.requestPermission()) !== 'granted') return 'denied';
    const registration = await navigator.serviceWorker.ready;
    const subscription =
      (await registration.pushManager.getSubscription()) ??
      (await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toKey(config.publicKey) }));
    await firstValueFrom(this.api.pushSubscribe({ ...subscription.toJSON(), ...getPrefs() }));
    return 'ok';
  }

  async disable() {
    const subscription = await this.current();
    if (!subscription) return;
    await firstValueFrom(this.api.pushUnsubscribe(subscription.endpoint)).catch(() => undefined);
    await subscription.unsubscribe();
  }

  async savePrefs() {
    const subscription = await this.current();
    if (!subscription) return;
    const { sound, vibrate } = getPrefs();
    await firstValueFrom(this.api.pushPreferences(subscription.endpoint, sound, vibrate));
  }

  test() { return firstValueFrom(this.api.pushTest()); }
}
