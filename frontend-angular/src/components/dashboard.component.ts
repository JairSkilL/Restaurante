import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { DatePipe, DecimalPipe, NgFor, NgIf } from '@angular/common';
import { Subscription } from 'rxjs';
import { ApiService } from '../services/api.service';
import { EventsService } from '../services/events.service';
import { errorMessage } from '../services/error-message';
import { Mesa, OrderStatus, Summary } from '../app/models';

interface Point { x: number; y: number; sales: number; orders: number; label: string; }
interface Slice { status: OrderStatus; label: string; color: string; count: number; }

const STATUSES: Omit<Slice, 'count'>[] = [
  { status: 'pendiente', label: 'Pendiente', color: '#f5a623' },
  { status: 'confirmado', label: 'Confirmado', color: '#4c78f0' },
  { status: 'en_preparacion', label: 'En preparación', color: '#9a6cf0' },
  { status: 'listo', label: 'Listo', color: '#2cc0d4' },
  { status: 'entregado', label: 'Entregado', color: '#35b86b' },
  { status: 'cancelado', label: 'Cancelado', color: '#e8566a' },
];

@Component({
  standalone: true,
  imports: [NgIf, NgFor, DatePipe, DecimalPipe],
  template: `
    <h1>Dashboard</h1>
    <p class="error" *ngIf="error">{{ error }}</p>
    <p *ngIf="!data && !error">Cargando…</p>
    <ng-container *ngIf="data">
      <div class="panel alerts" *ngIf="hasAlerts">
        <h2>Alertas</h2>
        <p class="alert-row warn" *ngFor="let p of data.alerts.lowStock">
          📦 Stock bajo: <b>{{ p.name }}</b> ({{ p.stock }} {{ p.unit }}, mínimo {{ p.stockMinimo }})
        </p>
        <p class="alert-row danger" *ngFor="let o of data.alerts.pendingPayments">
          💳 Pago sin verificar hace más de 15 min: pedido ···{{ o._id.slice(-4) }} (S/ {{ o.total | number: '1.2-2' }})
        </p>
        <p class="alert-row warn" *ngFor="let m of data.alerts.longTables">
          🍽️ Mesa {{ m.numero }} ocupada desde las {{ m.ocupadaDesde | date: 'HH:mm' }} (más de 2 horas)
        </p>
      </div>

      <div class="cards">
        <div class="panel stat violet">Usuarios <b>{{ data.users }}</b></div>
        <div class="panel stat teal">Platos <b>{{ data.products }}</b></div>
        <div class="panel stat pink">Pedidos <b>{{ data.orders }}</b></div>
        <div class="panel stat amber">
          Ventas entregadas <b>S/ {{ data.sales | number: '1.2-2' }}</b>
        </div>
      </div>

      <div class="charts">
        <div class="panel">
          <h2>Ventas de los últimos 7 días (S/)</h2>
          <svg class="chart" viewBox="0 0 640 260" role="img" aria-label="Ventas por día">
            <line *ngFor="let y of gridLines" x1="30" x2="610" [attr.y1]="y" [attr.y2]="y" />
            <polygon class="area" [attr.points]="areaPoints" />
            <polyline class="line" [attr.points]="linePoints" />
            <ng-container *ngFor="let p of points">
              <svg:circle [attr.cx]="p.x" [attr.cy]="p.y" r="4">
                <svg:title>{{ p.label }}: S/ {{ p.sales | number: '1.2-2' }}</svg:title>
              </svg:circle>
              <svg:text class="value" [attr.x]="p.x" [attr.y]="p.y - 12">
                {{ p.sales | number: '1.0-2' }}
              </svg:text>
              <svg:text [attr.x]="p.x" y="232">{{ p.label }}</svg:text>
              <svg:text [attr.x]="p.x" y="250">{{ p.orders }} ped.</svg:text>
            </ng-container>
          </svg>
          <p class="muted">
            Se agrupan por la fecha del pedido. Las ventas cuentan solo los entregados;
            el número de pedidos excluye los cancelados.
          </p>
        </div>

        <div class="panel">
          <h2>Pedidos por estado</h2>
          <div class="donut" [style.background]="donut">
            <div><b>{{ data.orders }}</b><span class="muted">Total</span></div>
          </div>
          <ul class="legend">
            <li *ngFor="let s of slices">
              <i [style.background]="s.color"></i>{{ s.label }} <b>{{ s.count }}</b>
            </li>
          </ul>
        </div>
      </div>

      <div class="panel">
        <h2>Estado de Mesas</h2>
        <div class="mini-mesas">
          <span *ngFor="let m of mesas" class="mini {{ m.estado }}" [title]="'Mesa ' + m.numero + ': ' + m.estado">{{ m.numero }}</span>
        </div>
        <p class="muted"><i class="dot libre"></i> Libre <i class="dot ocupada"></i> Ocupada <i class="dot por_cobrar"></i> Por cobrar</p>
      </div>

      <div class="charts">
        <div class="panel table">
          <h2>Pedidos recientes</h2>
          <table>
            <tr><th>Fecha</th><th>Cliente</th><th>Estado</th><th>Total</th></tr>
            <tr *ngFor="let order of data.recent">
              <td>{{ order.createdAt | date: 'dd/MM/yyyy HH:mm' }}</td>
              <td>{{ order.customer?.name ?? 'Usuario eliminado' }}</td>
              <td><span class="badge" [class]="order.status">{{ label(order.status) }}</span></td>
              <td>S/ {{ order.total | number: '1.2-2' }}</td>
            </tr>
          </table>
          <p *ngIf="!data.recent.length">Aún no hay pedidos.</p>
        </div>

        <div class="panel">
          <h2>Platos más vendidos</h2>
          <ng-container *ngFor="let dish of data.topDishes">
            <div class="dish"><span>{{ dish.name }}</span><b>{{ dish.quantity }}</b></div>
            <div class="bar"><div [style.width.%]="(dish.quantity / topMax) * 100"></div></div>
          </ng-container>
          <p *ngIf="!data.topDishes?.length">Aún no hay ventas entregadas.</p>
        </div>
      </div>
    </ng-container>
  `,
})
export class DashboardComponent implements OnInit, OnDestroy {
  private api = inject(ApiService);
  private events = inject(EventsService);
  data?: Summary;
  error = '';
  gridLines = [40, 80, 120, 160, 200];
  points: Point[] = [];
  linePoints = '';
  areaPoints = '';
  slices: Slice[] = [];
  donut = '';
  topMax = 1;
  mesas: Mesa[] = [];
  private sub?: Subscription;

  get hasAlerts() {
    const a = this.data?.alerts;
    return !!a && a.lowStock.length + a.pendingPayments.length + a.longTables.length > 0;
  }

  ngOnInit() {
    this.refresh();
    this.events.start();
    this.sub = this.events.events$.subscribe((e) => {
      if (['order:new', 'order:updated', 'mesa:updated', 'stock:low'].includes(e.event)) this.refresh();
    });
  }

  ngOnDestroy() { this.sub?.unsubscribe(); }

  private refresh() {
    this.api.mesas().subscribe({ next: (m) => (this.mesas = m), error: () => undefined });
    this.api.summary().subscribe({
      next: (data) => {
        this.buildSalesChart(data);
        this.buildDonut(data);
        this.topMax = Math.max(1, ...(data.topDishes ?? []).map((d) => d.quantity));
        this.data = data;
      },
      error: (e) => (this.error = errorMessage(e)),
    });
  }

  label(status: OrderStatus) {
    return STATUSES.find((s) => s.status === status)?.label ?? status;
  }

  private buildSalesChart(data: Summary) {
    const daily = data.daily ?? [];
    const max = Math.max(1, ...daily.map((d) => d.sales));
    this.points = daily.map((d, i) => ({
      x: 50 + i * 90,
      y: 200 - (d.sales / max) * 160,
      sales: d.sales,
      orders: d.orders,
      label: `${d.date.slice(8, 10)}/${d.date.slice(5, 7)}`,
    }));
    this.linePoints = this.points.map((p) => `${p.x},${p.y}`).join(' ');
    this.areaPoints = this.points.length
      ? `50,200 ${this.linePoints} ${this.points[this.points.length - 1].x},200`
      : '';
  }

  private buildDonut(data: Summary) {
    this.slices = STATUSES.map((s) => ({ ...s, count: data.byStatus[s.status] ?? 0 }));
    let start = 0;
    const parts = this.slices
      .filter((s) => s.count > 0)
      .map((s) => {
        const end = start + (s.count / data.orders) * 100;
        const part = `${s.color} ${start}% ${end}%`;
        start = end;
        return part;
      });
    this.donut = parts.length ? `conic-gradient(${parts.join(', ')})` : '#eef0f8';
  }
}
