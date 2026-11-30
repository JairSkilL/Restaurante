import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { DatePipe, DecimalPipe, NgFor, NgIf } from '@angular/common';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { ApiService } from '../services/api.service';
import { errorMessage } from '../services/error-message';
import { EventsService } from '../services/events.service';
import { Order, OrderStatus } from '../app/models';

@Component({
  standalone: true,
  imports: [NgIf, NgFor, DatePipe, DecimalPipe, ReactiveFormsModule],
  template: `
    <h1>Pedidos</h1>
    <p class="error" *ngIf="error">{{ error }}</p>

    <div class="panel actions">
      <select [formControl]="type" (change)="load(1)">
        <option value="">Todos los tipos</option>
        <option value="delivery">Delivery</option>
        <option value="recojo">Recojo</option>
        <option value="mesa">Mesa</option>
      </select>
      <select [formControl]="status" (change)="load(1)">
        <option value="">Todos los estados</option>
        <option *ngFor="let s of statuses" [value]="s">{{ s }}</option>
      </select>
      <select [formControl]="payment" (change)="load(1)">
        <option value="">Todos los pagos</option>
        <option value="pendiente">Pago pendiente</option>
        <option value="verificado">Pago verificado</option>
      </select>
      <button type="button" (click)="load(page)">Actualizar</button>
    </div>

    <div class="panel" *ngIf="selected">
      <h2>Pedido #{{ pad(selected.number) }} <span class="badge {{ selected.status }}">{{ selected.status }}</span></h2>
      <p *ngIf="selected.type !== 'mesa'">
        Cliente: {{ selected.customer?.name ?? 'Usuario eliminado' }}
        <span *ngIf="selected.customer">({{ selected.customer.email }}<span *ngIf="selected.customer.phone"> · {{ selected.customer.phone }}</span>)</span>
      </p>
      <p *ngIf="selected.type === 'mesa'">Mesa {{ selected.mesa_id?.numero }}</p>
      <p>Tipo: {{ selected.type }} <span *ngIf="selected.address">· {{ selected.address }}</span></p>
      <p *ngIf="selected.reference">Referencia: {{ selected.reference }}</p>
      <p *ngIf="selected.deliveryFee">Delivery: S/ {{ selected.deliveryFee | number: '1.2-2' }}
        <span *ngIf="selected.deliveryDistance">({{ selected.deliveryDistance / 1000 | number: '1.1-2' }} km)</span></p>
      <p *ngIf="selected.notes">Notas: {{ selected.notes }}</p>
      <ul>
        <li *ngFor="let item of selected.items">
          {{ item.quantity }} × {{ item.name }} (S/ {{ item.price | number: '1.2-2' }})
        </li>
      </ul>
      <p><strong>Total: S/ {{ selected.total | number: '1.2-2' }}</strong></p>
      <p>
        Pago: {{ selected.paymentMethod ?? '—' }} ·
        <span class="badge" [class.entregado]="selected.estado_pago === 'verificado'" [class.pendiente]="selected.estado_pago === 'pendiente'">
          {{ selected.estado_pago === 'verificado' ? 'Verificado' : 'Pendiente' }}
        </span>
      </p>
      <div *ngIf="selected.comprobante_pago" class="proof">
        <button type="button" class="alt" *ngIf="!proof" (click)="loadProof(selected._id)">Ver comprobante</button>
        <img *ngIf="proof" [src]="proof" alt="Comprobante de pago" />
      </div>
      <div class="actions">
        <button type="button" *ngIf="selected.estado_pago === 'pendiente' && selected.status !== 'cancelado'"
                (click)="confirmPayment()">Confirmar Pago</button>
        <button type="button" *ngFor="let s of next[selected.status]" [class.danger]="s === 'cancelado'" (click)="change(s)">
          Pasar a {{ s }}
        </button>
        <button type="button" class="alt" (click)="selected = undefined; proof = ''">Cerrar</button>
      </div>
    </div>

    <div class="panel table">
      <table>
        <tr><th>#</th><th>Fecha</th><th>Tipo</th><th>Cliente / Mesa</th><th>Estado</th><th>Pago</th><th>Total</th><th></th></tr>
        <tr *ngFor="let order of orders">
          <td>{{ pad(order.number) }}</td>
          <td>{{ order.createdAt | date: 'dd/MM HH:mm' }}</td>
          <td>{{ order.type }}</td>
          <td>{{ order.type === 'mesa' ? 'Mesa ' + order.mesa_id?.numero : (order.customer?.name ?? 'Usuario eliminado') }}</td>
          <td><span class="badge {{ order.status }}">{{ order.status }}</span></td>
          <td>{{ order.paymentMethod ?? '—' }} · {{ order.estado_pago === 'verificado' ? '✔' : 'pend.' }}</td>
          <td>S/ {{ order.total | number: '1.2-2' }}</td>
          <td><button type="button" (click)="show(order._id)">Ver detalle</button></td>
        </tr>
      </table>
      <p *ngIf="!orders.length">No hay pedidos para mostrar.</p>
      <div class="actions">
        <button type="button" [disabled]="page <= 1" (click)="load(page - 1)">Anterior</button>
        <span>Página {{ page }} de {{ pages || 1 }}</span>
        <button type="button" [disabled]="page >= pages" (click)="load(page + 1)">Siguiente</button>
      </div>
    </div>
  `,
})
export class OrdersComponent implements OnInit, OnDestroy {
  private api = inject(ApiService);
  private events = inject(EventsService);
  private sub?: Subscription;
  statuses: OrderStatus[] = [
    'pendiente', 'confirmado', 'en_preparacion', 'listo', 'entregado', 'cancelado',
  ];
  // Debe coincidir con las transiciones del backend
  next: Record<OrderStatus, OrderStatus[]> = {
    pendiente: ['confirmado', 'en_preparacion', 'cancelado'],
    confirmado: ['en_preparacion', 'cancelado'],
    en_preparacion: ['listo'],
    listo: ['entregado'],
    entregado: [],
    cancelado: [],
  };
  status = new FormControl('', { nonNullable: true });
  type = new FormControl('', { nonNullable: true });
  payment = new FormControl('', { nonNullable: true });
  orders: Order[] = [];
  selected?: Order;
  proof = '';
  page = 1;
  pages = 1;
  error = '';

  ngOnInit() {
    this.load(1);
    this.events.start();
    this.sub = this.events.events$.subscribe((e) => {
      if (e.event === 'order:new' || e.event === 'order:updated') this.load(this.page);
    });
  }
  ngOnDestroy() { this.sub?.unsubscribe(); }

  pad(n?: number) { return String(n ?? 0).padStart(3, '0'); }

  load(page: number) {
    this.error = '';
    this.api
      .orders({ status: this.status.value, type: this.type.value, estado_pago: this.payment.value, page, limit: 10 })
      .subscribe({
        next: (result) => {
          if (!result.data.length && page > 1) return this.load(page - 1);
          this.orders = result.data;
          this.page = result.page;
          this.pages = result.pages;
        },
        error: (e) => (this.error = errorMessage(e)),
      });
  }

  show(id: string) {
    this.error = '';
    this.proof = '';
    this.api.order(id).subscribe({
      next: (order) => (this.selected = order),
      error: (e) => (this.error = errorMessage(e)),
    });
  }

  loadProof(id: string) {
    this.api.proof(id).subscribe({
      next: (r) => (this.proof = r.dataUrl),
      error: (e) => (this.error = errorMessage(e)),
    });
  }

  confirmPayment() {
    if (!this.selected) return;
    const id = this.selected._id;
    this.api.confirmPayment(id).subscribe({
      next: () => { this.load(this.page); this.show(id); },
      error: (e) => (this.error = errorMessage(e)),
    });
  }

  change(status: OrderStatus) {
    if (!this.selected) return;
    if (status === 'cancelado' && !confirm('¿Cancelar este pedido?')) return;
    const id = this.selected._id;
    this.api.setStatus(id, status).subscribe({
      next: () => {
        this.load(this.page);
        this.show(id);
      },
      error: (e) => (this.error = errorMessage(e)),
    });
  }
}
