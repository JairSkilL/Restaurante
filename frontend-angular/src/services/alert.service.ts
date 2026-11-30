import { Injectable, signal } from '@angular/core';

// Aviso sonoro y visual cuando llega un pedido nuevo
@Injectable({ providedIn: 'root' })
export class AlertService {
  readonly banner = signal<string>('');
  private ctx?: AudioContext;
  private timer?: ReturnType<typeof setTimeout>;

  notify(message: string) {
    this.banner.set(message);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.banner.set(''), 8000);
    this.beep();
  }

  dismiss() { this.banner.set(''); }

  private beep() {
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
