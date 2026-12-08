import { Component, OnInit, inject } from '@angular/core';
import { DatePipe, NgFor, NgIf } from '@angular/common';
import { Router } from '@angular/router';
import { AppNotification } from '../app/models';
import { ApiService } from '../services/api.service';
import { errorMessage } from '../services/error-message';

const TYPE_LABEL: Record<string, string> = {
  pedido_nuevo: 'Nuevo pedido',
  pedido_cancelado: 'Pedido cancelado',
  pedido_listo: 'Pedido listo',
  cuenta_solicitada: 'Cuenta solicitada',
  stock_bajo: 'Inventario bajo',
  pago_pendiente: 'Pago pendiente',
};

@Component({
  standalone: true,
  imports: [NgIf, NgFor, DatePipe],
  template: `
    <div class="actions between">
      <h1>Notificaciones</h1>
      <button type="button" class="alt" [disabled]="!unread" (click)="markAll()">Marcar todas como leídas</button>
    </div>
    <p class="error" *ngIf="error">{{ error }}</p>
    <div class="panel table">
      <table>
        <tr><th></th><th>Tipo</th><th>Detalle</th><th>Fecha y hora</th><th></th></tr>
        <tr *ngFor="let n of items" [class.unread-row]="!n.read">
          <td><span class="sev {{ n.severity }}"></span></td>
          <td>{{ label(n.type) }}</td>
          <td><b>{{ n.title }}</b><br /><span class="muted">{{ n.message }}</span></td>
          <td>{{ n.createdAt | date: 'dd/MM/yyyy HH:mm' }}</td>
          <td class="actions">
            <button type="button" (click)="open(n)">Ver</button>
            <button type="button" class="alt" *ngIf="!n.read" (click)="markOne(n)">Marcar leída</button>
          </td>
        </tr>
      </table>
      <p *ngIf="!items.length">Todavía no hay notificaciones.</p>
      <div class="actions">
        <button type="button" [disabled]="page <= 1" (click)="load(page - 1)">Anterior</button>
        <span>Página {{ page }} de {{ pages || 1 }}</span>
        <button type="button" [disabled]="page >= pages" (click)="load(page + 1)">Siguiente</button>
      </div>
    </div>
  `,
})
export class NotificationsComponent implements OnInit {
  private api = inject(ApiService);
  private router = inject(Router);
  items: AppNotification[] = [];
  page = 1;
  pages = 1;
  unread = 0;
  error = '';

  ngOnInit() { this.load(1); }
  label(type: string) { return TYPE_LABEL[type] ?? type; }

  load(page: number) {
    this.api.notifications({ page, limit: 15 }).subscribe({
      next: (r) => {
        this.items = r.data;
        this.page = r.page;
        this.pages = r.pages;
        this.unread = r.unread;
      },
      error: (e) => (this.error = errorMessage(e)),
    });
  }

  markOne(n: AppNotification) {
    this.api.markNotificationRead(n._id).subscribe(() => {
      n.read = true;
      this.unread = Math.max(0, this.unread - 1);
    });
  }

  markAll() {
    this.api.markAllNotificationsRead().subscribe(() => this.load(this.page));
  }

  open(n: AppNotification) {
    if (!n.read) this.markOne(n);
    this.router.navigate([n.type === 'stock_bajo' ? '/inventario' : n.entity === 'Mesa' ? '/mozos' : '/pedidos']);
  }
}
