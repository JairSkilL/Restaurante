import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { DatePipe, NgFor, NgIf } from '@angular/common';
import { Subscription } from 'rxjs';
import { Order, OrderStatus } from '../app/models';
import { ApiService } from '../services/api.service';
import { errorMessage } from '../services/error-message';
import { EventsService } from '../services/events.service';

@Component({
  standalone: true,
  imports: [NgIf, NgFor, DatePipe],
  template: `
    <h1>Cocina</h1>
    <p class="error" *ngIf="error">{{ error }}</p>
    <div class="kds">
      <section *ngFor="let col of columns" class="kds-col">
        <h2>{{ col.title }} <span class="badge {{ col.status }}">{{ by(col.status).length }}</span></h2>
        <article class="kds-card" *ngFor="let o of by(col.status)">
          <header>
            <strong>#{{ pad(o.number) }}</strong>
            <span>{{ o.type === 'mesa' ? 'Mesa ' + o.mesa_id?.numero : o.type }}</span>
            <small class="muted">{{ o.createdAt | date: 'HH:mm' }}</small>
          </header>
          <ul><li *ngFor="let i of o.items"><b>{{ i.quantity }}×</b> {{ i.name }}</li></ul>
          <p class="note" *ngIf="o.notes">📝 {{ o.notes }}</p>
          <button type="button" *ngIf="col.next" (click)="move(o, col.next)">{{ col.action }}</button>
        </article>
        <p class="muted" *ngIf="!by(col.status).length">Sin pedidos</p>
      </section>
    </div>
  `,
})
export class CocinaComponent implements OnInit, OnDestroy {
  private api = inject(ApiService);
  private events = inject(EventsService);
  private sub?: Subscription;
  orders: Order[] = [];
  error = '';
  columns: { status: OrderStatus; title: string; next?: OrderStatus; action?: string }[] = [
    { status: 'pendiente', title: 'Nuevos', next: 'en_preparacion', action: 'Empezar' },
    { status: 'en_preparacion', title: 'En preparación', next: 'listo', action: 'Marcar listo' },
    { status: 'listo', title: 'Listos' },
  ];

  ngOnInit() {
    this.load();
    this.events.start();
    this.sub = this.events.events$.subscribe((e) => {
      if (e.event === 'order:new' || e.event === 'order:updated') this.load();
    });
  }
  ngOnDestroy() { this.sub?.unsubscribe(); }

  pad(n?: number) { return String(n ?? 0).padStart(3, '0'); }

  // "confirmado" se muestra junto a los nuevos
  by(status: OrderStatus) {
    return this.orders.filter((o) => o.status === status || (status === 'pendiente' && o.status === 'confirmado'));
  }

  load() {
    this.api.kitchenOrders().subscribe({
      next: (orders) => (this.orders = orders),
      error: (e) => (this.error = errorMessage(e)),
    });
  }

  move(order: Order, status: OrderStatus) {
    this.api.setStatus(order._id, status).subscribe({
      next: () => this.load(),
      error: (e) => (this.error = errorMessage(e)),
    });
  }
}
