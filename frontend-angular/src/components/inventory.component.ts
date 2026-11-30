import { Component, OnInit, inject } from '@angular/core';
import { DatePipe, DecimalPipe, NgFor, NgIf } from '@angular/common';
import { FormBuilder, FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { debounceTime } from 'rxjs';
import { Movement, StockItem } from '../app/models';
import { ApiService } from '../services/api.service';
import { errorMessage } from '../services/error-message';

@Component({
  standalone: true,
  imports: [NgIf, NgFor, DatePipe, DecimalPipe, ReactiveFormsModule],
  template: `
    <h1>Inventario</h1>
    <p class="error" *ngIf="error">{{ error }}</p>
    <p class="ok" *ngIf="info">{{ info }}</p>

    <form class="panel" *ngIf="adjusting" [formGroup]="form" (ngSubmit)="save()">
      <h2>Movimiento de stock: {{ adjusting.name }}</h2>
      <p class="muted">Stock actual: {{ adjusting.stock }} {{ adjusting.unit }}</p>
      <div class="grid">
        <label>Tipo
          <select formControlName="type">
            <option value="entrada">Entrada (compra)</option>
            <option value="salida">Salida (merma)</option>
            <option value="ajuste">Ajuste (conteo real)</option>
          </select>
        </label>
        <label>{{ form.controls.type.value === 'ajuste' ? 'Nuevo stock' : 'Cantidad' }}
          <input type="number" min="0" step="any" formControlName="quantity" />
        </label>
        <label>Motivo <input formControlName="reason" maxlength="200" placeholder="Compra a proveedor…" /></label>
      </div>
      <div class="actions">
        <button [disabled]="form.invalid">Registrar</button>
        <button type="button" class="alt" (click)="adjusting = undefined">Cancelar</button>
      </div>
    </form>

    <div class="panel actions">
      <input type="search" [formControl]="search" placeholder="Buscar plato" />
      <label class="check"><input type="checkbox" [formControl]="onlyLow" (change)="load(1)" /> Solo stock bajo</label>
      <button type="button" class="alt" (click)="load(page)">Actualizar</button>
    </div>

    <div class="panel table">
      <table>
        <tr><th>Plato</th><th>Control</th><th>Stock</th><th>Mínimo</th><th>Estado</th><th></th></tr>
        <tr *ngFor="let p of items">
          <td>{{ p.name }}</td>
          <td>{{ p.isStockTracked ? 'Sí' : 'No' }}</td>
          <td>{{ p.isStockTracked ? (p.stock | number: '1.0-2') + ' ' + p.unit : '—' }}</td>
          <td>{{ p.isStockTracked ? p.stockMinimo : '—' }}</td>
          <td>
            <span class="badge cancelado" *ngIf="p.isStockTracked && p.stock <= 0">Agotado</span>
            <span class="badge pendiente" *ngIf="p.isStockTracked && p.stock > 0 && p.stock <= p.stockMinimo">Stock bajo</span>
            <span class="badge entregado" *ngIf="!p.isStockTracked || p.stock > p.stockMinimo">OK</span>
          </td>
          <td class="actions">
            <button type="button" *ngIf="p.isStockTracked" (click)="adjust(p)">Mover stock</button>
            <button type="button" class="alt" (click)="loadKardex(p)">Kardex</button>
          </td>
        </tr>
      </table>
      <p *ngIf="!items.length">No hay productos para mostrar.</p>
      <p class="muted">Para activar el control de un plato, edítalo en "Platos" (control de stock, mínimo y unidad).</p>
      <div class="actions">
        <button type="button" [disabled]="page <= 1" (click)="load(page - 1)">Anterior</button>
        <span>Página {{ page }} de {{ pages || 1 }}</span>
        <button type="button" [disabled]="page >= pages" (click)="load(page + 1)">Siguiente</button>
      </div>
    </div>

    <div class="panel table">
      <h2>Kardex{{ kardexFor ? ': ' + kardexFor.name : ' (últimos movimientos)' }}
        <button type="button" class="alt" *ngIf="kardexFor" (click)="kardexFor = undefined; loadMovements()">Ver todos</button>
      </h2>
      <table>
        <tr><th>Fecha</th><th>Plato</th><th>Tipo</th><th>Cant.</th><th>Antes</th><th>Después</th><th>Motivo</th><th>Usuario</th></tr>
        <tr *ngFor="let m of movements">
          <td>{{ m.date | date: 'dd/MM HH:mm' }}</td>
          <td>{{ m.productId?.name }}</td>
          <td>{{ m.type }}</td>
          <td>{{ m.quantity }}</td>
          <td>{{ m.previousStock }}</td>
          <td>{{ m.newStock }}</td>
          <td>{{ m.reason }}</td>
          <td>{{ m.userId?.name ?? '—' }}</td>
        </tr>
      </table>
      <p *ngIf="!movements.length">Sin movimientos.</p>
    </div>
  `,
})
export class InventoryComponent implements OnInit {
  private api = inject(ApiService);
  items: StockItem[] = [];
  movements: Movement[] = [];
  adjusting?: StockItem;
  kardexFor?: StockItem;
  search = new FormControl('', { nonNullable: true });
  onlyLow = new FormControl(false, { nonNullable: true });
  page = 1;
  pages = 1;
  error = '';
  info = '';
  form = inject(FormBuilder).nonNullable.group({
    type: ['entrada' as 'entrada' | 'salida' | 'ajuste'],
    quantity: [0, [Validators.required, Validators.min(0)]],
    reason: ['', [Validators.required, Validators.minLength(3)]],
  });

  ngOnInit() {
    this.load(1);
    this.loadMovements();
    this.search.valueChanges.pipe(debounceTime(300)).subscribe(() => this.load(1));
  }

  load(page: number) {
    this.api
      .stock({ search: this.search.value, lowStock: this.onlyLow.value ? 'true' : '', page, limit: 15 })
      .subscribe({
        next: (r) => {
          this.items = r.data;
          this.page = r.page;
          this.pages = r.pages;
        },
        error: (e) => (this.error = errorMessage(e)),
      });
  }

  loadMovements() {
    this.api.movements({ productId: this.kardexFor?._id ?? '', limit: 20 }).subscribe({
      next: (r) => (this.movements = r.data),
      error: (e) => (this.error = errorMessage(e)),
    });
  }

  loadKardex(p: StockItem) {
    this.kardexFor = p;
    this.loadMovements();
  }

  adjust(p: StockItem) {
    this.adjusting = p;
    this.info = this.error = '';
    this.form.reset({ type: 'entrada', quantity: 0, reason: '' });
  }

  save() {
    if (!this.adjusting || this.form.invalid) return;
    this.error = this.info = '';
    this.api.adjustStock({ productId: this.adjusting._id, ...this.form.getRawValue() }).subscribe({
      next: () => {
        this.info = `Stock de "${this.adjusting!.name}" actualizado`;
        this.adjusting = undefined;
        this.load(this.page);
        this.loadMovements();
      },
      error: (e) => (this.error = errorMessage(e)),
    });
  }
}
