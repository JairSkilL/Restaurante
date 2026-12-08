import { Component, ElementRef, HostListener, OnDestroy, OnInit, inject } from '@angular/core';
import { NgClass, NgFor, NgIf } from '@angular/common';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { AppNotification } from '../app/models';
import { ApiService } from '../services/api.service';
import { EventsService } from '../services/events.service';
import { timeAgo } from '../services/time-ago';

@Component({
  selector: 'app-notification-bell',
  standalone: true,
  imports: [NgIf, NgFor, NgClass],
  template: `
    <div class="bell-wrap">
      <button type="button" class="bell" aria-label="Notificaciones" [attr.aria-expanded]="open" (click)="toggle()">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7M10 20a2 2 0 0 0 4 0" /></svg>
        <span class="bell-count" *ngIf="unread > 0">{{ unread > 99 ? '99+' : unread }}</span>
      </button>

      <div class="notif-panel" *ngIf="open" role="dialog" aria-label="Notificaciones">
        <header>
          <strong>Notificaciones</strong>
          <button type="button" class="link" [disabled]="!unread" (click)="markAll()">Marcar todas como leídas</button>
        </header>
        <p class="muted empty" *ngIf="!items.length">Aún no hay notificaciones.</p>
        <ul>
          <li *ngFor="let n of items" [class.unread]="!n.read">
            <span class="sev {{ n.severity }}" [attr.title]="n.severity"></span>
            <button type="button" class="notif-item" (click)="go(n)">
              <b>{{ n.title }}</b>
              <small *ngIf="n.message">{{ n.message }}</small>
              <small class="muted">{{ ago(n.createdAt) }}</small>
            </button>
            <button type="button" class="link" *ngIf="!n.read" (click)="markOne(n)" title="Marcar como leída">✓</button>
          </li>
        </ul>
        <footer><button type="button" class="link" (click)="viewAll()">Ver todas las notificaciones →</button></footer>
      </div>
    </div>
  `,
})
export class NotificationBellComponent implements OnInit, OnDestroy {
  private api = inject(ApiService);
  private events = inject(EventsService);
  private router = inject(Router);
  private host = inject(ElementRef);
  private sub?: Subscription;
  private tick?: ReturnType<typeof setInterval>;
  items: AppNotification[] = [];
  unread = 0;
  open = false;
  now = Date.now();

  ngOnInit() {
    this.load();
    this.events.start();
    this.sub = this.events.events$.subscribe((e) => {
      if (e.event === 'notification:new') this.load();
    });
    // Refresca "hace X min" sin pedir datos nuevos
    this.tick = setInterval(() => (this.now = Date.now()), 30000);
  }

  ngOnDestroy() {
    this.sub?.unsubscribe();
    clearInterval(this.tick);
  }

  @HostListener('document:click', ['$event'])
  outside(event: Event) {
    if (this.open && !this.host.nativeElement.contains(event.target)) this.open = false;
  }

  ago(date: string) { return timeAgo(date, this.now); }

  load() {
    this.api.notifications({ limit: 8 }).subscribe({
      next: (page) => {
        this.items = page.data;
        this.unread = page.unread;
      },
      error: () => undefined,
    });
  }

  toggle() {
    this.open = !this.open;
    if (this.open) this.load();
  }

  markOne(n: AppNotification) {
    if (n.read) return;
    this.api.markNotificationRead(n._id).subscribe(() => {
      n.read = true;
      this.unread = Math.max(0, this.unread - 1);
    });
  }

  markAll() {
    this.api.markAllNotificationsRead().subscribe(() => {
      this.items.forEach((n) => (n.read = true));
      this.unread = 0;
    });
  }

  // Cada aviso lleva a la pantalla donde se atiende
  go(n: AppNotification) {
    this.markOne(n);
    this.open = false;
    const target = n.type === 'stock_bajo' ? '/inventario' : n.entity === 'Mesa' ? '/mozos' : '/pedidos';
    this.router.navigate([target]);
  }

  viewAll() {
    this.open = false;
    this.router.navigate(['/notificaciones']);
  }
}
