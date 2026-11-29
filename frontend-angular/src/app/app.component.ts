import { Component, inject } from '@angular/core';
import { DatePipe, NgFor, NgIf } from '@angular/common';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../services/auth.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [NgIf, NgFor, DatePipe, RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div [class.layout]="auth.isAdmin">
      <aside class="sidebar" *ngIf="auth.isAdmin">
        <div class="logo"><span>R</span> Restaurante</div>
        <div class="profile">
          <div class="avatar">{{ auth.user?.name?.charAt(0) }}</div>
          <strong>{{ auth.user?.name }}</strong>
          <small>Panel de gestión</small>
        </div>
        <nav>
          <a *ngFor="let link of links" [routerLink]="link.path" routerLinkActive="active">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path [attr.d]="link.icon" /></svg>
            {{ link.label }}
          </a>
        </nav>
        <button type="button" class="logout" (click)="auth.logout()">Cerrar sesión</button>
      </aside>
      <div class="content">
        <div class="topbar" *ngIf="auth.isAdmin">
          <span>Administración del restaurante</span>
          <span>{{ today | date: 'dd/MM/yyyy' }}</span>
        </div>
        <main><router-outlet></router-outlet></main>
      </div>
    </div>
  `,
})
export class AppComponent {
  auth = inject(AuthService);
  today = new Date();
  links = [
    { path: '/dashboard', label: 'Dashboard', icon: 'M3 3h8v8H3zM13 3h8v5h-8zM13 11h8v10h-8zM3 14h8v7H3z' },
    { path: '/platos', label: 'Platos', icon: 'M3 17h18M5 17a7 7 0 0 1 14 0M12 10V7M10 7h4M4 20h16' },
    { path: '/pedidos', label: 'Pedidos', icon: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6' },
    { path: '/usuarios', label: 'Usuarios', icon: 'M8 7a4 4 0 1 0 8 0a4 4 0 1 0-8 0M4 21a8 8 0 0 1 16 0' },
  ];
}

