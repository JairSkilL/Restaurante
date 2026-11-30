import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { DecimalPipe, NgClass, NgFor, NgIf } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { environment } from '../environments/environment';
import { Category, Mesa, Product } from '../app/models';
import { ApiService } from '../services/api.service';
import { compressImage } from '../services/compress-image';
import { errorMessage } from '../services/error-message';
import { EventsService } from '../services/events.service';

interface Line { product: Product; quantity: number; }

const CATEGORIES: { value: '' | Category; label: string }[] = [
  { value: '', label: 'Todo' },
  { value: 'entrada', label: 'Entradas' },
  { value: 'plato_principal', label: 'Platos' },
  { value: 'postre', label: 'Postres' },
  { value: 'bebida', label: 'Bebidas' },
];

@Component({
  standalone: true,
  imports: [NgIf, NgFor, NgClass, DecimalPipe, FormsModule],
  template: `
    <h1>Mozo · Mesas</h1>
    <p class="error" *ngIf="error">{{ error }}</p>
    <p class="ok" *ngIf="info">{{ info }}</p>

    <div class="mesa-legend muted">
      <span><i class="dot libre"></i> Libre</span>
      <span><i class="dot ocupada"></i> Ocupada</span>
      <span><i class="dot por_cobrar"></i> Por cobrar</span>
    </div>
    <div class="mesa-grid">
      <button type="button" *ngFor="let m of mesas" class="mesa" [ngClass]="m.estado"
              [class.selected]="m._id === current?._id" (click)="select(m)">
        <b>{{ m.numero }}</b>
        <small>{{ label(m.estado) }}</small>
        <small *ngIf="owed(m) > 0">S/ {{ owed(m) | number: '1.2-2' }}</small>
      </button>
    </div>

    <div class="panel" *ngIf="current">
      <div class="actions between">
        <h2>Mesa {{ current.numero }} · {{ label(current.estado) }}</h2>
        <button type="button" class="alt" (click)="current = undefined">Cerrar</button>
      </div>

      <section *ngIf="current.unpaid.length" class="bill">
        <h3>Cuenta pendiente: S/ {{ owed(current) | number: '1.2-2' }}</h3>
        <div class="bill-row" *ngFor="let o of current.unpaid">
          <span>Pedido ···{{ o._id.slice(-4) }} · {{ o.status }} · S/ {{ o.total | number: '1.2-2' }}
            <em *ngIf="o.proofSent" class="muted">(comprobante enviado)</em></span>
          <span class="actions">
            <button type="button" *ngIf="o.status === 'listo'" (click)="deliver(o._id)">Entregado</button>
            <button type="button" (click)="payCash(o._id)">Efectivo</button>
            <button type="button" class="alt" (click)="openYape(o._id)">Yape</button>
          </span>
        </div>

        <div class="yape" *ngIf="yapeOrder">
          <img [src]="yapeQr" alt="QR de Yape" width="160" height="160" />
          <div>
            <p><strong>{{ yapeName }}</strong></p>
            <p class="muted">Pide al cliente que pague por Yape y sube la captura.</p>
            <input type="file" accept="image/*" (change)="onProof($event)" />
            <p class="error" *ngIf="proofError">{{ proofError }}</p>
            <div class="actions">
              <button type="button" [disabled]="!proof || busy" (click)="sendYape()">Registrar pago Yape</button>
              <button type="button" class="alt" (click)="yapeOrder = ''">Cancelar</button>
            </div>
          </div>
        </div>
      </section>

      <div class="actions">
        <button type="button" class="alt" *ngIf="current.estado !== 'libre' && !current.unpaid.length"
                (click)="setEstado('libre')">Liberar mesa</button>
        <button type="button" class="alt" *ngIf="current.estado === 'por_cobrar'" (click)="setEstado('ocupada')">
          Volver a ocupada
        </button>
      </div>

      <h3>Tomar pedido</h3>
      <div class="actions chips">
        <button type="button" *ngFor="let c of categories" [class.alt]="c.value !== category"
                (click)="category = c.value; loadMenu()">{{ c.label }}</button>
        <input type="search" placeholder="Buscar plato" [(ngModel)]="search" (input)="loadMenu()" />
      </div>
      <div class="product-grid compact">
        <article class="p-card" *ngFor="let p of menu">
          <div class="p-img"><img [src]="p.imageUrl" [alt]="p.name" loading="lazy" /></div>
          <div class="p-body">
            <h4>{{ p.name }}</h4>
            <p class="p-price">S/ {{ p.price | number: '1.2-2' }}</p>
            <button type="button" class="p-btn" (click)="add(p)">Agregar</button>
          </div>
        </article>
      </div>
      <p *ngIf="!menu.length" class="muted">No hay platos disponibles.</p>

      <div class="cart" *ngIf="lines.length">
        <h3>Pedido</h3>
        <div class="bill-row" *ngFor="let l of lines">
          <span>{{ l.product.name }}</span>
          <span class="actions">
            <button type="button" class="alt" (click)="change(l, -1)">−</button>
            <b>{{ l.quantity }}</b>
            <button type="button" class="alt" (click)="change(l, 1)">+</button>
            <span>S/ {{ l.product.price * l.quantity | number: '1.2-2' }}</span>
          </span>
        </div>
        <label>Notas para cocina <input [(ngModel)]="notes" maxlength="300" placeholder="Sin cebolla, bien cocido…" /></label>
        <div class="actions between">
          <strong>Total: S/ {{ total | number: '1.2-2' }}</strong>
          <button type="button" [disabled]="busy" (click)="send()">Enviar a Cocina</button>
        </div>
      </div>
    </div>
  `,
})
export class MozoComponent implements OnInit, OnDestroy {
  private api = inject(ApiService);
  private events = inject(EventsService);
  private sub?: Subscription;
  mesas: Mesa[] = [];
  current?: Mesa;
  menu: Product[] = [];
  categories = CATEGORIES;
  category: '' | Category = '';
  search = '';
  lines: Line[] = [];
  notes = '';
  error = '';
  info = '';
  busy = false;
  yapeOrder = '';
  proof = '';
  proofError = '';
  yapeName = environment.yapeName;
  yapeQr = environment.yapeQr;

  get total() { return this.lines.reduce((sum, l) => sum + l.product.price * l.quantity, 0); }

  ngOnInit() {
    this.loadMesas();
    this.loadMenu();
    this.events.start();
    this.sub = this.events.events$.subscribe((e) => {
      if (e.event === 'mesa:updated' || e.event === 'order:updated' || e.event === 'order:new') this.loadMesas();
    });
  }
  ngOnDestroy() { this.sub?.unsubscribe(); }

  label(estado: string) {
    return estado === 'libre' ? 'Libre' : estado === 'ocupada' ? 'Ocupada' : 'Por cobrar';
  }
  owed(m: Mesa) { return m.unpaid.reduce((s, o) => s + o.total, 0); }

  loadMesas() {
    this.api.mesas().subscribe({
      next: (mesas) => {
        this.mesas = mesas;
        if (this.current) this.current = mesas.find((m) => m._id === this.current!._id);
      },
      error: (e) => (this.error = errorMessage(e)),
    });
  }

  loadMenu() {
    this.api.menu({ category: this.category, search: this.search }).subscribe({
      next: (page) => (this.menu = page.data),
      error: (e) => (this.error = errorMessage(e)),
    });
  }

  select(mesa: Mesa) {
    if (this.current?._id !== mesa._id) {
      this.lines = [];
      this.notes = '';
      this.yapeOrder = '';
    }
    this.current = mesa;
    this.error = this.info = '';
  }

  add(product: Product) {
    const line = this.lines.find((l) => l.product._id === product._id);
    if (line) line.quantity++;
    else this.lines.push({ product, quantity: 1 });
  }
  change(line: Line, delta: number) {
    line.quantity += delta;
    if (line.quantity <= 0) this.lines = this.lines.filter((l) => l !== line);
  }

  send() {
    if (!this.current || !this.lines.length) return;
    this.busy = true;
    this.error = this.info = '';
    const items = this.lines.map((l) => ({ productId: l.product._id, quantity: l.quantity }));
    this.api.createMesaOrder(this.current._id, items, this.notes).subscribe({
      next: () => {
        this.busy = false;
        this.info = `Pedido enviado a cocina (mesa ${this.current!.numero})`;
        this.lines = [];
        this.notes = '';
        this.loadMesas();
      },
      error: (e) => {
        this.busy = false;
        this.error = errorMessage(e);
      },
    });
  }

  payCash(orderId: string) {
    if (!confirm('¿Confirmas que recibiste el pago en efectivo?')) return;
    this.api.payCash(orderId).subscribe({
      next: () => { this.info = 'Pago en efectivo registrado'; this.loadMesas(); },
      error: (e) => (this.error = errorMessage(e)),
    });
  }

  deliver(orderId: string) {
    this.api.setStatus(orderId, 'entregado').subscribe({
      next: () => this.loadMesas(),
      error: (e) => (this.error = errorMessage(e)),
    });
  }

  openYape(orderId: string) {
    this.yapeOrder = orderId;
    this.proof = this.proofError = '';
  }

  async onProof(event: Event) {
    const file = (event.target as HTMLInputElement).files?.[0];
    this.proof = this.proofError = '';
    if (!file) return;
    try {
      this.proof = await compressImage(file);
    } catch (e) {
      this.proofError = (e as Error).message;
    }
  }

  sendYape() {
    this.busy = true;
    this.api.payYape(this.yapeOrder, this.proof).subscribe({
      next: () => {
        this.busy = false;
        this.yapeOrder = '';
        this.info = 'Comprobante enviado: el administrador confirmará el pago';
        this.loadMesas();
      },
      error: (e) => {
        this.busy = false;
        this.error = errorMessage(e);
      },
    });
  }

  setEstado(estado: 'libre' | 'ocupada' | 'por_cobrar') {
    if (!this.current) return;
    this.api.setMesaEstado(this.current._id, estado).subscribe({
      next: () => this.loadMesas(),
      error: (e) => (this.error = errorMessage(e)),
    });
  }
}
