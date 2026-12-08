import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { DatePipe, DecimalPipe, NgClass, NgFor, NgIf } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { Mesa, OrderStatus, PeriodKey, Summary } from '../app/models';
import { ApiService } from '../services/api.service';
import { AuthService } from '../services/auth.service';
import { errorMessage } from '../services/error-message';
import { EventsService } from '../services/events.service';

const STATUS_META: { key: OrderStatus; label: string; color: string }[] = [
  { key: 'pendiente', label: 'Pendiente', color: '#e8a33d' },
  { key: 'confirmado', label: 'Confirmado', color: '#4a7fd4' },
  { key: 'en_preparacion', label: 'En preparación', color: '#8a63c8' },
  { key: 'listo', label: 'Listo', color: '#2ba3b5' },
  { key: 'entregado', label: 'Entregado', color: '#35a56a' },
  { key: 'cancelado', label: 'Cancelado', color: '#d64b4b' },
];

const PERIODS: { key: PeriodKey; label: string }[] = [
  { key: 'hoy', label: 'Hoy' },
  { key: 'semana', label: 'Esta semana' },
  { key: 'mes', label: 'Este mes' },
  { key: 'anio', label: 'Este año' },
  { key: 'custom', label: 'Personalizado' },
];

const DAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const fmtDay = (d: string, withWeekday = false) => {
  const [y, m, day] = d.split('-');
  const name = DAYS[new Date(`${d}T00:00:00Z`).getUTCDay()];
  return `${withWeekday ? name + ' ' : ''}${day}/${m}/${y}`;
};

// Geometría del gráfico (viewBox 720x300)
const W = 720, H = 300, L = 62, R = 18, T = 18, B = 40;
const CIRC = 2 * Math.PI * 70;

interface StatCard { label: string; value: string; hint: string; icon: string; tone: string; change: number | null; inverse?: boolean; }

@Component({
  standalone: true,
  imports: [NgIf, NgFor, NgClass, DatePipe, DecimalPipe, FormsModule, RouterLink],
  template: `
    <p class="error" *ngIf="error">{{ error }}</p>
    <ng-container *ngIf="data as d">
      <div class="dash-head">
        <div>
          <h1>¡Hola, {{ auth.user?.name }}!</h1>
          <p class="muted">Resumen general de tu restaurante · {{ d.users }} usuarios · {{ d.products }} platos</p>
        </div>
        <div class="period-box">
          <div class="seg" role="tablist" aria-label="Período">
            <button type="button" *ngFor="let p of periods" role="tab" [class.on]="p.key === period"
                    [attr.aria-selected]="p.key === period" (click)="choose(p.key)">{{ p.label }}</button>
          </div>
          <div class="custom" *ngIf="period === 'custom'">
            <label>Desde <input type="date" [(ngModel)]="from" [max]="to || d.range.today" /></label>
            <label>Hasta <input type="date" [(ngModel)]="to" [min]="from" /></label>
            <button type="button" [disabled]="!from || !to || from > to" (click)="load()">Aplicar</button>
          </div>
          <p class="range-label">
            <b>{{ rangeText }}</b>
            <button type="button" class="link" title="Solo restablece los filtros de la vista: no se borra ningún dato" (click)="choose('semana')">Restablecer filtros</button>
          </p>
        </div>
      </div>

      <div class="stat-grid">
        <article class="panel stat-card" *ngFor="let s of stats">
          <span class="stat-icon {{ s.tone }}"><svg viewBox="0 0 24 24" aria-hidden="true"><path [attr.d]="s.icon" /></svg></span>
          <div class="stat-body">
            <small>{{ s.label }}</small>
            <strong>{{ s.value }}</strong>
            <span class="muted">{{ s.hint }}</span>
          </div>
          <span class="delta" *ngIf="s.change !== null"
                [ngClass]="(s.change === 0) ? 'flat' : ((s.change > 0) !== !!s.inverse ? 'up' : 'down')">
            {{ s.change > 0 ? '▲' : s.change < 0 ? '▼' : '■' }} {{ s.change > 0 ? '+' : '' }}{{ s.change }}%
          </span>
          <span class="delta none" *ngIf="s.change === null" title="Sin datos suficientes en el período anterior">Sin comparación</span>
        </article>
      </div>

      <div class="dash-main">
        <section class="panel">
          <div class="panel-head">
            <div>
              <h2>Ventas {{ granLabel }} (S/)</h2>
              <p class="muted">Solo pedidos entregados · anterior: {{ prevText }}</p>
            </div>
            <div class="total-box">
              <strong>S/ {{ d.totals.sales | number: '1.2-2' }}</strong>
              <span class="delta" *ngIf="d.changes.sales !== null" [ngClass]="d.changes.sales >= 0 ? 'up' : 'down'">
                {{ d.changes.sales >= 0 ? '▲ +' : '▼ ' }}{{ d.changes.sales }}% vs período anterior
              </span>
              <span class="muted" *ngIf="d.changes.sales === null">Sin ventas en el período anterior</span>
            </div>
          </div>

          <div class="chart-box" (mouseleave)="hover = -1">
            <svg viewBox="0 0 720 300" class="sales-chart" role="img" aria-label="Ventas del período">
              <g *ngFor="let t of chart.ticks">
                <line [attr.x1]="chart.left" [attr.x2]="chart.right" [attr.y1]="t.y" [attr.y2]="t.y" class="grid-line" />
                <text [attr.x]="chart.left - 8" [attr.y]="t.y + 4" class="axis end">S/ {{ t.label }}</text>
              </g>
              <path *ngIf="chart.area" [attr.d]="chart.area" class="area" />
              <path *ngIf="chart.prevLine" [attr.d]="chart.prevLine" class="prev-line" />
              <path *ngIf="chart.line" [attr.d]="chart.line" class="main-line" />
              <g *ngFor="let p of chart.points; let i = index">
                <circle *ngIf="chart.showDots || i === hover" [attr.cx]="p.x" [attr.cy]="p.y" [attr.r]="i === hover ? 5 : 3.5" class="dot-pt" />
                <text *ngIf="p.showLabel" [attr.x]="p.x" y="278" class="axis">{{ p.label }}</text>
                <rect [attr.x]="p.x - chart.step / 2" [attr.y]="chart.top" [attr.width]="chart.step" [attr.height]="chart.bottom - chart.top"
                      class="hit" (mouseenter)="hover = i" (click)="hover = i" />
              </g>
              <line *ngIf="hover >= 0" [attr.x1]="chart.points[hover].x" [attr.x2]="chart.points[hover].x" [attr.y1]="chart.top" [attr.y2]="chart.bottom" class="cursor" />
            </svg>
            <div class="tooltip" *ngIf="hover >= 0 && chart.points[hover] as p"
                 [style.left.%]="p.x / 7.2" [class.flip]="p.x > 500">
              <b>{{ p.label }}</b>
              <span>Ventas: S/ {{ p.value | number: '1.2-2' }}</span>
              <span class="muted" *ngIf="p.prev !== null">Período anterior: S/ {{ p.prev | number: '1.2-2' }}</span>
            </div>
          </div>
          <p class="muted legend-line"><i class="k main"></i> Período seleccionado <i class="k prev"></i> Período anterior</p>
        </section>

        <section class="panel">
          <h2>Pedidos por estado</h2>
          <div class="donut-wrap">
            <svg viewBox="0 0 200 200" class="donut-svg" role="img" aria-label="Pedidos por estado">
              <circle cx="100" cy="100" r="70" class="donut-bg" />
              <circle *ngFor="let s of donut" cx="100" cy="100" r="70" class="donut-seg" [attr.stroke]="s.color"
                      [attr.stroke-dasharray]="s.dash" [attr.stroke-dashoffset]="s.offset" transform="rotate(-90 100 100)" />
              <text x="100" y="98" class="donut-total">{{ d.totals.orders }}</text>
              <text x="100" y="120" class="donut-sub">Total</text>
            </svg>
          </div>
          <ul class="status-legend">
            <li *ngFor="let s of statusRows">
              <i [style.background]="s.color"></i>
              <span>{{ s.label }}</span>
              <b>{{ s.count }}</b>
              <small class="muted">{{ s.pct }}%</small>
            </li>
          </ul>
        </section>
      </div>

      <div class="dash-main two">
        <section class="panel">
          <div class="panel-head">
            <h2>Estado de Mesas</h2>
            <a routerLink="/mozos" class="more">Ver todas →</a>
          </div>
          <div class="mesa-cards">
            <div *ngFor="let m of mesas" class="mesa-card {{ m.estado }}">
              <b>Mesa {{ m.numero }}</b>
              <span>{{ m.estado === 'libre' ? 'Libre' : m.estado === 'ocupada' ? 'Ocupada' : 'Por cobrar' }}</span>
              <small *ngIf="m.estado !== 'libre' && m.ocupadaDesde">{{ elapsed(m.ocupadaDesde) }}</small>
              <small *ngIf="owed(m) > 0">S/ {{ owed(m) | number: '1.2-2' }}</small>
            </div>
          </div>
          <p class="muted legend-line"><i class="dot libre"></i> Libre <i class="dot ocupada"></i> Ocupada <i class="dot por_cobrar"></i> Por cobrar</p>
        </section>

        <section class="panel">
          <div class="panel-head">
            <h2>Actividad reciente</h2>
            <a routerLink="/pedidos" class="more">Ver historial →</a>
          </div>
          <p class="muted" *ngIf="!d.recent.length">Todavía no hay pedidos.</p>
          <ul class="activity">
            <li *ngFor="let o of d.recent">
              <span class="act-dot {{ o.status }}"></span>
              <div class="act-main">
                <b>Pedido #{{ pad(o.number) }}</b>
                <small class="muted">{{ where(o) }} · {{ o.createdAt | date: 'HH:mm' : '-0500' }} · {{ o.createdAt | date: 'dd/MM/yyyy' : '-0500' }}</small>
              </div>
              <span class="badge {{ o.status }}">{{ statusLabel(o.status) }}</span>
              <b class="act-total">S/ {{ o.total | number: '1.2-2' }}</b>
            </li>
          </ul>
        </section>
      </div>

      <div class="dash-main two">
        <section class="panel alerts" *ngIf="hasAlerts">
          <h2>Alertas</h2>
          <p class="alert-row warn" *ngFor="let p of d.alerts.lowStock">
            📦 Stock bajo: <b>{{ p.name }}</b> ({{ p.stock }} {{ p.unit }}, mínimo {{ p.stockMinimo }})
          </p>
          <p class="alert-row danger" *ngFor="let o of d.alerts.pendingPayments">
            💳 Pago sin verificar hace más de 15 min: pedido ···{{ o._id.slice(-4) }} (S/ {{ o.total | number: '1.2-2' }})
          </p>
          <p class="alert-row warn" *ngFor="let m of d.alerts.longTables">
            🍽️ Mesa {{ m.numero }} ocupada desde las {{ m.ocupadaDesde | date: 'HH:mm' : '-0500' }} (más de 2 horas)
          </p>
        </section>
        <section class="panel">
          <h2>Platos más vendidos del período</h2>
          <p class="muted" *ngIf="!d.topDishes.length">Sin pedidos entregados en este período.</p>
          <div *ngFor="let dish of d.topDishes">
            <div class="dish"><span>{{ dish.name }}</span><b>{{ dish.quantity }}</b></div>
            <div class="bar"><div [style.width.%]="(dish.quantity / topMax) * 100"></div></div>
          </div>
        </section>
      </div>
    </ng-container>
    <p *ngIf="!data && !error">Cargando…</p>
  `,
})
export class DashboardComponent implements OnInit, OnDestroy {
  private api = inject(ApiService);
  private events = inject(EventsService);
  auth = inject(AuthService);
  private sub?: Subscription;
  private tick?: ReturnType<typeof setInterval>;

  periods = PERIODS;
  period: PeriodKey = 'semana';
  from = '';
  to = '';
  data?: Summary;
  mesas: Mesa[] = [];
  stats: StatCard[] = [];
  statusRows: { label: string; color: string; count: number; pct: number }[] = [];
  donut: { color: string; dash: string; offset: number }[] = [];
  chart = this.emptyChart();
  hover = -1;
  topMax = 1;
  now = Date.now();
  error = '';

  get hasAlerts() {
    const a = this.data?.alerts;
    return !!a && a.lowStock.length + a.pendingPayments.length + a.longTables.length > 0;
  }
  get rangeText() {
    const r = this.data?.range;
    if (!r) return '';
    return r.from === r.to ? fmtDay(r.from, true) : `Del ${fmtDay(r.from, true)} al ${fmtDay(r.to, true)}`;
  }
  get prevText() {
    const r = this.data?.range;
    return r ? (r.previousFrom === r.previousTo ? fmtDay(r.previousFrom) : `${fmtDay(r.previousFrom)} – ${fmtDay(r.previousTo)}`) : '';
  }
  get granLabel() {
    return { hour: 'por hora', day: 'por día', week: 'por semana', month: 'por mes' }[this.data?.range.granularity ?? 'day'];
  }

  ngOnInit() {
    this.load();
    this.events.start();
    this.sub = this.events.events$.subscribe((e) => {
      if (['order:new', 'order:updated', 'mesa:updated', 'stock:low'].includes(e.event)) this.load(true);
    });
    this.tick = setInterval(() => (this.now = Date.now()), 30000);
  }

  ngOnDestroy() {
    this.sub?.unsubscribe();
    clearInterval(this.tick);
  }

  choose(period: PeriodKey) {
    this.period = period;
    if (period !== 'custom') this.load();
    else if (!this.from) {
      // Valor inicial cómodo: el mes en curso hasta hoy
      const today = this.data?.range.today ?? '';
      this.to = today;
      this.from = `${today.slice(0, 7)}-01`;
    }
  }

  load(silent = false) {
    if (!silent) this.error = '';
    const filters: Record<string, string | null> = { period: this.period };
    if (this.period === 'custom') Object.assign(filters, { from: this.from, to: this.to });
    this.api.summary(filters).subscribe({
      next: (data) => this.apply(data),
      error: (e) => (this.error = errorMessage(e)),
    });
    this.api.mesas().subscribe({ next: (m) => (this.mesas = m), error: () => undefined });
  }

  private apply(d: Summary) {
    this.data = d;
    this.hover = -1;
    this.topMax = Math.max(1, ...d.topDishes.map((x) => x.quantity));
    const t = d.totals;
    this.stats = [
      { label: 'Total de pedidos', value: String(t.orders), hint: 'Pedidos registrados en el período', tone: 'brown', change: d.changes.orders,
        icon: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6' },
      { label: 'Ventas entregadas', value: `S/ ${t.sales.toFixed(2)}`, hint: `${t.delivered} pedidos entregados`, tone: 'green', change: d.changes.sales,
        icon: 'M12 3v18M16.5 7.5C15.5 6.4 14 6 12 6c-2.3 0-4 1-4 2.8 0 4.2 8.5 1.8 8.5 6.2 0 1.8-1.8 3-4.5 3-2 0-3.8-.6-4.8-1.8' },
      { label: 'Ticket promedio', value: `S/ ${t.avgTicket.toFixed(2)}`, hint: 'Venta promedio por pedido entregado', tone: 'amber', change: d.changes.avgTicket,
        icon: 'M4 18l5-6 4 3 7-9M15 6h5v5' },
      { label: 'Pedidos cancelados', value: String(t.cancelled), hint: 'No se suman a las ventas', tone: 'red', change: d.changes.cancelled, inverse: true,
        icon: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M9 9l6 6M15 9l-6 6' },
    ];

    this.statusRows = STATUS_META.map((s) => ({
      label: s.label,
      color: s.color,
      count: t.byStatus[s.key] ?? 0,
      pct: t.orders ? Math.round(((t.byStatus[s.key] ?? 0) / t.orders) * 1000) / 10 : 0,
    }));
    let acc = 0;
    this.donut = t.orders
      ? this.statusRows.filter((s) => s.count > 0).map((s) => {
          const len = (s.count / t.orders) * CIRC;
          const seg = { color: s.color, dash: `${len} ${CIRC - len}`, offset: -acc };
          acc += len;
          return seg;
        })
      : [];
    this.chart = this.buildChart(d);
  }

  private emptyChart() {
    return {
      left: L, right: W - R, top: T, bottom: H - B, step: 0, showDots: true,
      ticks: [] as { y: number; label: string }[],
      points: [] as { x: number; y: number; label: string; value: number; prev: number | null; showLabel: boolean }[],
      line: '', area: '', prevLine: '',
    };
  }

  private buildChart(d: Summary) {
    const c = this.emptyChart();
    const { sales, previous, labels } = d.chart;
    const n = sales.length;
    const maxVal = Math.max(1, ...sales, ...previous.map((v) => v ?? 0));
    // Escala "redonda": 4 divisiones con un tope limpio
    const rough = maxVal / 4;
    const pow = Math.pow(10, Math.floor(Math.log10(rough)));
    const stepVal = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((v) => v >= rough) ?? rough;
    const top = stepVal * 4;
    const plotH = H - B - T;
    const y = (v: number) => T + plotH - (v / top) * plotH;
    c.ticks = [0, 1, 2, 3, 4].map((i) => ({ y: y(stepVal * i), label: (stepVal * i).toLocaleString('es-PE', { maximumFractionDigits: 1 }) }));

    const plotW = W - L - R;
    c.step = n > 0 ? plotW / n : plotW;
    const x = (i: number) => L + c.step * (i + 0.5);
    const every = Math.max(1, Math.ceil(n / 12)); // etiquetas del eje sin amontonarse
    c.showDots = n <= 31;
    c.points = sales.map((v, i) => ({ x: x(i), y: y(v), label: labels[i], value: v, prev: previous[i] ?? null, showLabel: i % every === 0 }));
    const path = (pts: { x: number; y: number }[]) => pts.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
    c.line = n ? path(c.points) : '';
    c.area = n ? `${path(c.points)} L${x(n - 1).toFixed(1)} ${y(0)} L${x(0).toFixed(1)} ${y(0)} Z` : '';
    // La línea anterior se corta donde ese período no tiene intervalos
    const prevPts = previous.map((v, i) => (v === null ? null : { x: x(i), y: y(v) })).filter((p): p is { x: number; y: number } => !!p);
    c.prevLine = prevPts.length > 1 ? path(prevPts) : '';
    return c;
  }

  pad(n: number) { return String(n).padStart(3, '0'); }
  statusLabel(s: OrderStatus) { return STATUS_META.find((m) => m.key === s)?.label ?? s; }
  where(o: { type: string; mesa: number | null }) { return o.type === 'mesa' ? `Mesa ${o.mesa ?? '—'}` : o.type === 'delivery' ? 'Delivery' : 'Recojo'; }
  owed(m: Mesa) { return m.unpaid.reduce((s, o) => s + o.total, 0); }
  elapsed(since: string) {
    const min = Math.max(0, Math.round((this.now - new Date(since).getTime()) / 60000));
    return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60} min`;
  }
}
