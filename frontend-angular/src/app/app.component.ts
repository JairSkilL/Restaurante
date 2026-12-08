import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { DatePipe, NgFor, NgIf } from '@angular/common';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Subscription, filter } from 'rxjs';
import { Role } from './models';
import { NotificationBellComponent } from '../components/notification-bell.component';
import { AlertService } from '../services/alert.service';
import { AuthService } from '../services/auth.service';
import { EventsService } from '../services/events.service';

interface NavLink { path: string; label: string; icon: string; roles: Role[]; }

const ROLE_LABEL: Record<string, string> = { admin: 'Administrador', mozo: 'Mozo', cocina: 'Cocina' };

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [NgIf, NgFor, DatePipe, NotificationBellComponent, RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="toast" *ngIf="alerts.banner()" (click)="alerts.dismiss()" role="alert">{{ alerts.banner() }}</div>
    <div [class.layout]="showShell">
      <aside class="sidebar" *ngIf="showShell">
        <div class="logo"><span>R</span> Restaurante</div>
        <div class="profile">
          <div class="avatar">{{ auth.user?.name?.charAt(0) }}</div>
          <strong>{{ auth.user?.name }}</strong>
          <small>{{ roleLabel }}</small>
        </div>
        <nav>
          <a *ngFor="let link of visibleLinks" [routerLink]="link.path" routerLinkActive="active">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path [attr.d]="link.icon" /></svg>
            {{ link.label }}
          </a>
        </nav>
        <button type="button" class="logout" (click)="auth.logout()">Cerrar sesión</button>
      </aside>
      <div class="content">
        <div class="topbar" *ngIf="showShell">
          <span>Administración del restaurante</span>
          <span class="topbar-right">
            <span>{{ today | date: 'dd/MM/yyyy' }}</span>
            <app-notification-bell *ngIf="auth.isAdmin"></app-notification-bell>
          </span>
        </div>
        <main><router-outlet></router-outlet></main>
      </div>
    </div>
  `,
})
export class AppComponent implements OnInit, OnDestroy {
  auth = inject(AuthService);
  alerts = inject(AlertService);
  private events = inject(EventsService);
  private router = inject(Router);
  private subs: Subscription[] = [];
  today = new Date();
  links: NavLink[] = [
    { path: '/dashboard', label: 'Dashboard', icon: 'M3 3h8v8H3zM13 3h8v5h-8zM13 11h8v10h-8zM3 14h8v7H3z', roles: ['admin'] },
    { path: '/mozos', label: 'Mesas', icon: 'M4 10h16M6 10v9M18 10v9M3 6h18v4H3z', roles: ['admin', 'mozo'] },
    { path: '/cocina', label: 'Cocina', icon: 'M6 13a4 4 0 1 1 1-7.9A4 4 0 0 1 15 5a4 4 0 0 1 3 8M6 13v7h12v-7', roles: ['admin', 'cocina'] },
    { path: '/pedidos', label: 'Pedidos', icon: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6', roles: ['admin'] },
    { path: '/platos', label: 'Platos', icon: 'M3 17h18M5 17a7 7 0 0 1 14 0M12 10V7M10 7h4M4 20h16', roles: ['admin'] },
    { path: '/inventario', label: 'Inventario', icon: 'M3 7l9-4 9 4-9 4zM3 7v10l9 4 9-4V7M12 11v10', roles: ['admin'] },
    { path: '/usuarios', label: 'Usuarios', icon: 'M8 7a4 4 0 1 0 8 0a4 4 0 1 0-8 0M4 21a8 8 0 0 1 16 0', roles: ['admin'] },
    { path: '/configuracion', label: 'Configuración', icon: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6M4 12h2M18 12h2M12 4v2M12 18v2M6.300 6.300l1.400 1.400M16.300 16.300l1.400 1.400M17.700 6.300l-1.400 1.400M7.700 16.300l-1.400 1.400', roles: ['admin', 'mozo', 'cocina'] },
  ];

  get showShell() { return this.auth.isStaff && !this.auth.mustChangePassword; }
  get roleLabel() { return ROLE_LABEL[this.auth.user?.role ?? ''] ?? ''; }
  get visibleLinks() { return this.links.filter((l) => this.auth.hasRole(...l.roles)); }

  ngOnInit() {
    // Conexión en tiempo real mientras haya sesión del personal
    this.subs.push(
      this.router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe(() => {
        if (this.showShell) this.events.start();
        else this.events.stop();
      }),
      this.events.events$.subscribe((e) => {
        const role = this.auth.user?.role;
        // Administrador y cocina: pedido nuevo
        if (e.event === 'order:new' && (role === 'admin' || role === 'cocina')) {
          const where = e.data?.mesa ? ` · Mesa ${e.data.mesa}` : e.data?.type ? ` · ${e.data.type}` : '';
          this.alerts.notify(`🔔 Nuevo pedido${where}`);
        }
        // Mozo: la cocina dejó un pedido listo para llevar a la mesa
        if (e.event === 'order:updated' && role === 'mozo' && e.data?.status === 'listo' && e.data?.number) {
          this.alerts.notify(`🍽️ Pedido #${String(e.data.number).padStart(3, '0')} listo para entregar`);
        }
      }),
    );
  }

  ngOnDestroy() { this.subs.forEach((s) => s.unsubscribe()); }
}
