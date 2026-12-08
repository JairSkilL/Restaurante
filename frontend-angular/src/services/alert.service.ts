import { Injectable, signal } from '@angular/core';

const PREFS_KEY = 'restaurante_prefs';

// Preferencias de este dispositivo (se editan en Configuración)
export function getPrefs(): { sound: boolean; vibrate: boolean } {
  try {
    const p = JSON.parse(localStorage.getItem(PREFS_KEY) ?? '{}');
    return { sound: p.sound !== false, vibrate: p.vibrate !== false };
  } catch {
    return { sound: true, vibrate: true };
  }
}
export function setPrefs(prefs: { sound: boolean; vibrate: boolean }) {
  try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch { /* almacenamiento no disponible */ }
}

// Aviso sonoro, vibración y mensaje cuando llega un pedido nuevo
@Injectable({ providedIn: 'root' })
export class AlertService {
  readonly banner = signal<string>('');
  private ctx?: AudioContext;
  private timer?: ReturnType<typeof setTimeout>;

  notify(message: string) {
    this.banner.set(message);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.banner.set(''), 8000);
    this.alert();
  }

  // Sonido y vibración según lo permitido en Configuración (force sirve para las pruebas)
  alert(force?: { sound?: boolean; vibrate?: boolean }) {
    const prefs = getPrefs();
    if (force?.sound ?? prefs.sound) this.beep();
    if (force?.vibrate ?? prefs.vibrate) navigator.vibrate?.([220, 100, 220]);
  }

  dismiss() { this.banner.set(''); }

  beep() {
    try {
      this.ctx ??= new AudioContext();
      const ctx = this.ctx;
      if (ctx.state === 'suspended') void ctx.resume();
      [880, 1175].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.0001, ctx.currentTime + i * 0.2);
        gain.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + i * 0.2 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + i * 0.2 + 0.18);
        osc.connect(gain).connect(ctx.destination);
        osc.start(ctx.currentTime + i * 0.2);
        osc.stop(ctx.currentTime + i * 0.2 + 0.2);
      });
    } catch {
      /* el navegador puede bloquear el audio hasta que haya un clic */
    }
  }
}
