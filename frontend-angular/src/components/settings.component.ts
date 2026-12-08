import { Component, HostListener, OnInit, inject } from '@angular/core';
import { NgIf } from '@angular/common';
import { AlertService, getPrefs, setPrefs } from '../services/alert.service';
import { PushService } from '../services/push.service';

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [NgIf],
  template: `
    <div class="settings" style="max-width:640px">
      <h1>Configuración</h1>
      <p class="muted">Elige cómo recibir los avisos de pedidos en este dispositivo.</p>

      <section class="card">
        <h2>Notificaciones en el celular</h2>
        <p *ngIf="needsInstall">En iPhone/iPad solo funcionan con la app instalada (iOS 16.4 o superior): toca <b>Compartir</b> → <b>Agregar a pantalla de inicio</b>, abre la app desde su icono y vuelve aquí.</p>
        <ng-container *ngIf="!needsInstall">
          <p class="muted" *ngIf="!push.supported">Este navegador no admite notificaciones.</p>
          <div class="row" *ngIf="push.supported">
            <div><b>Avisos en la barra de notificaciones</b><br /><small class="muted">{{ pushOn ? 'Activados en este dispositivo.' : 'Desactivados.' }}</small></div>
            <button type="button" (click)="togglePush()" [disabled]="busy || denied">{{ pushOn ? 'Desactivar' : 'Activar' }}</button>
          </div>
          <p class="error" *ngIf="denied">Las notificaciones están bloqueadas en los ajustes del navegador.</p>
        </ng-container>
        <p class="muted">En Android el tono lo define el sistema (ajustes de notificaciones del navegador).</p>
      </section>

      <section class="card">
        <h2>Sonido y vibración</h2>
        <label class="row"><span><b>Sonido</b><br /><small class="muted">Aviso sonoro con el panel abierto y sonido de la notificación.</small></span>
          <input type="checkbox" [checked]="sound" (change)="change('sound', $any($event.target).checked)" /></label>
        <label class="row"><span><b>Vibración</b><br /><small class="muted">Funciona en Android; iPhone no la permite desde la web.</small></span>
          <input type="checkbox" [checked]="vibrate" (change)="change('vibrate', $any($event.target).checked)" /></label>
        <button type="button" (click)="test()" [disabled]="busy">Probar aviso</button>
      </section>

      <section class="card" *ngIf="!installed">
        <h2>Instalar la app</h2>
        <button type="button" *ngIf="installEvent" (click)="installEvent.prompt()">Agregar a la pantalla de inicio</button>
        <p *ngIf="!installEvent && ios">Toca <b>Compartir</b> y luego <b>Agregar a pantalla de inicio</b>.</p>
        <p class="muted" *ngIf="!installEvent && !ios">En el menú del navegador elige «Instalar app» o «Agregar a pantalla de inicio».</p>
      </section>
      <p *ngIf="message" role="status">{{ message }}</p>
    </div>
  `,
})
export class SettingsComponent implements OnInit {
  push = inject(PushService);
  private alerts = inject(AlertService);
  sound = true;
  vibrate = true;
  pushOn = false;
  denied = false;
  busy = false;
  message = '';
  installEvent: (Event & { prompt: () => Promise<void> }) | null = null;
  ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  installed = window.matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true;

  get needsInstall() { return this.ios && !this.installed; }

  @HostListener('window:beforeinstallprompt', ['$event'])
  onInstall(e: Event) { e.preventDefault(); this.installEvent = e as never; }

  async ngOnInit() {
    const prefs = getPrefs();
    this.sound = prefs.sound;
    this.vibrate = prefs.vibrate;
    if (this.push.supported) {
      this.denied = Notification.permission === 'denied';
      this.pushOn = !!(await this.push.current()) && Notification.permission === 'granted';
    }
  }

  async togglePush() {
    this.busy = true;
    this.message = '';
    try {
      if (this.pushOn) {
        await this.push.disable();
        this.pushOn = false;
      } else {
        const result = await this.push.enable();
        this.denied = Notification.permission === 'denied';
        this.pushOn = result === 'ok';
        this.message = result === 'ok' ? 'Listo: recibirás avisos en la barra de notificaciones.'
          : result === 'denied' ? 'Bloqueaste las notificaciones; actívalas en los ajustes del navegador.'
          : 'Las notificaciones no están disponibles por ahora.';
      }
    } catch {
      this.message = 'No se pudo completar la acción. Inténtalo de nuevo.';
    } finally {
      this.busy = false;
    }
  }

  change(key: 'sound' | 'vibrate', value: boolean) {
    this[key] = value;
    setPrefs({ sound: this.sound, vibrate: this.vibrate });
    if (value) this.alerts.alert({ sound: key === 'sound', vibrate: key === 'vibrate' });
    if (this.pushOn) void this.push.savePrefs().catch(() => undefined);
  }

  async test() {
    this.alerts.alert();
    if (!this.pushOn) { this.message = 'Probaste sonido y vibración. Activa las notificaciones para probar la barra del celular.'; return; }
    this.busy = true;
    try {
      const r = await this.push.test();
      this.message = r.sent ? 'Te enviamos una notificación de prueba; mira la barra de tu celular.' : 'No se pudo enviar. Desactiva y vuelve a activar las notificaciones.';
    } catch {
      this.message = 'No se pudo enviar la prueba.';
    } finally {
      this.busy = false;
    }
  }
}
