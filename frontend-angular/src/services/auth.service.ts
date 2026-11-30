import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { finalize, tap } from 'rxjs';
import { environment } from '../environments/environment';
import { Role, Session } from '../app/models';

const KEY = 'restaurante_staff_session';
export const STAFF: Role[] = ['admin', 'mozo', 'cocina'];

// Pantalla de inicio de cada rol
export const HOME: Record<string, string> = { admin: '/dashboard', mozo: '/mozos', cocina: '/cocina' };

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);
  private url = `${environment.apiUrl}/auth`;
  private session: Session | null = this.restore();

  get token() { return this.session?.token ?? null; }
  get user() { return this.session?.user ?? null; }
  get isStaff() { return !!this.user && STAFF.includes(this.user.role); }
  get isAdmin() { return this.user?.role === 'admin'; }
  get mustChangePassword() { return !!this.user?.mustChangePassword; }
  get home() { return HOME[this.user?.role ?? ''] ?? '/login'; }
  hasRole(...roles: Role[]) { return !!this.user && roles.includes(this.user.role); }

  // Acepta correo o celular
  login(identifier: string, password: string) {
    const body = identifier.includes('@') ? { email: identifier.trim(), password } : { phone: identifier.trim(), password };
    return this.http.post<Session>(`${this.url}/login`, body).pipe(
      tap((session) => {
        if (STAFF.includes(session.user.role)) this.save(session);
      }),
    );
  }

  register(data: { name: string; email: string; password: string }) {
    return this.http.post<Session>(`${this.url}/register`, data);
  }

  changeTempPassword(newPassword: string) {
    return this.http.post<Session>(`${this.url}/change-temp-password`, { newPassword }).pipe(
      tap((session) => this.save(session)),
    );
  }

  logout() {
    this.http
      .post(`${this.url}/logout`, {})
      .pipe(finalize(() => this.clear()))
      .subscribe({ error: () => undefined });
  }

  clear() {
    this.session = null;
    sessionStorage.removeItem(KEY);
    this.router.navigate(['/login']);
  }

  private save(session: Session) {
    this.session = session;
    sessionStorage.setItem(KEY, JSON.stringify(session));
  }

  private restore(): Session | null {
    try {
      return JSON.parse(sessionStorage.getItem(KEY) ?? 'null');
    } catch {
      return null;
    }
  }
}
