import { Component, OnInit, inject } from '@angular/core';
import { NgFor, NgIf } from '@angular/common';
import { FormBuilder, FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { debounceTime } from 'rxjs';
import { ApiService } from '../services/api.service';
import { AuthService } from '../services/auth.service';
import { errorMessage } from '../services/error-message';
import { Role, User } from '../app/models';

@Component({
  standalone: true,
  imports: [NgIf, NgFor, ReactiveFormsModule],
  template: `
    <h1>Usuarios y clientes</h1>
    <p class="error" *ngIf="error">{{ error }}</p>

    <div class="panel temp" *ngIf="temp">
      <h2>Clave temporal para {{ temp.name }}</h2>
      <p class="temp-pass">{{ temp.password }}</p>
      <p class="muted">Anótala o compártela ahora: no se vuelve a mostrar. Al ingresar deberá crear una clave nueva.</p>
      <div class="actions">
        <button type="button" (click)="copy()">Copiar</button>
        <a class="btn-link" *ngIf="temp.phone" [href]="whatsapp()" target="_blank" rel="noopener">Enviar por WhatsApp</a>
        <button type="button" class="alt" (click)="temp = undefined">Listo</button>
      </div>
    </div>

    <form class="panel" *ngIf="editing" [formGroup]="form" (ngSubmit)="save()">
      <h2>Editar {{ editing.email }}</h2>
      <div class="grid">
        <label>Nombre <input formControlName="name" maxlength="80" /></label>
        <label>Rol
          <select formControlName="role">
            <option value="cliente">cliente</option>
            <option value="mozo">mozo</option>
            <option value="cocina">cocina</option>
            <option value="admin">admin</option>
          </select>
        </label>
        <label class="check"><input type="checkbox" formControlName="active" /> Activo</label>
      </div>
      <div class="actions">
        <button [disabled]="form.invalid">Guardar</button>
        <button type="button" class="alt" (click)="editing = undefined">Cancelar</button>
      </div>
    </form>

    <div class="panel actions">
      <input type="search" [formControl]="search" placeholder="Buscar por nombre, correo o celular" class="wide" />
    </div>

    <div class="panel table">
      <table>
        <tr><th>Nombre</th><th>Correo</th><th>Celular</th><th>Rol</th><th>Estado</th><th>Acciones</th></tr>
        <tr *ngFor="let user of users">
          <td>{{ user.name }}</td>
          <td>{{ user.email }}</td>
          <td>{{ user.phone || '—' }}</td>
          <td>{{ user.role }}</td>
          <td>{{ user.active ? 'Activo' : 'Inactivo' }}<span *ngIf="user.mustChangePassword" class="muted"> · clave temporal</span></td>
          <td class="actions">
            <!-- La propia cuenta no se edita desde aquí -->
            <ng-container *ngIf="user._id !== auth.user?.id">
              <button type="button" (click)="edit(user)">Editar</button>
              <button type="button" class="alt" (click)="resetPassword(user)">Generar clave temporal</button>
              <button type="button" class="alt" (click)="toggle(user)">{{ user.active ? 'Desactivar' : 'Activar' }}</button>
              <button type="button" class="danger" (click)="remove(user)">Eliminar</button>
            </ng-container>
          </td>
        </tr>
      </table>
      <p *ngIf="!users.length">No se encontraron usuarios.</p>
    </div>
  `,
})
export class UsersComponent implements OnInit {
  private api = inject(ApiService);
  auth = inject(AuthService);
  users: User[] = [];
  editing?: User;
  temp?: { name: string; password: string; phone?: string };
  error = '';
  search = new FormControl('', { nonNullable: true });
  form = inject(FormBuilder).nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    role: ['cliente' as Role],
    active: [true],
  });

  ngOnInit() {
    this.load();
    this.search.valueChanges.pipe(debounceTime(300)).subscribe(() => this.load());
  }

  load() {
    this.api.users(this.search.value).subscribe({
      next: (users) => (this.users = users),
      error: (e) => (this.error = errorMessage(e)),
    });
  }

  edit(user: User) {
    this.editing = user;
    this.form.patchValue(user);
  }

  save() {
    if (!this.editing || this.form.invalid) return;
    this.error = '';
    this.api.updateUser(this.editing._id, this.form.getRawValue()).subscribe({
      next: () => {
        this.editing = undefined;
        this.load();
      },
      error: (e) => (this.error = errorMessage(e)),
    });
  }

  resetPassword(user: User) {
    if (!confirm(`¿Generar una clave temporal para ${user.name}? Se cerrará su sesión actual.`)) return;
    this.error = '';
    this.api.resetPassword(user._id).subscribe({
      next: (r) => {
        this.temp = { name: user.name, password: r.temporaryPassword, phone: user.phone };
        this.load();
      },
      error: (e) => (this.error = errorMessage(e)),
    });
  }

  copy() {
    if (this.temp) void navigator.clipboard?.writeText(this.temp.password);
  }

  whatsapp() {
    const phone = (this.temp?.phone ?? '').replace(/\D/g, '');
    const text = encodeURIComponent(`Hola ${this.temp?.name}, tu clave temporal es: ${this.temp?.password}. Al ingresar te pediremos crear una nueva.`);
    return `https://wa.me/${phone.startsWith('51') ? phone : '51' + phone}?text=${text}`;
  }

  toggle(user: User) {
    const verb = user.active ? 'desactivar' : 'activar';
    if (!confirm(`¿${verb[0].toUpperCase() + verb.slice(1)} a ${user.name}?`)) return;
    this.error = '';
    this.api.setUserStatus(user._id, !user.active).subscribe({
      next: () => this.load(),
      error: (e) => (this.error = errorMessage(e)),
    });
  }

  remove(user: User) {
    const question = `¿Eliminar definitivamente a ${user.name} (${user.email})? No se puede deshacer.`;
    if (!confirm(question)) return;
    this.error = '';
    this.api.deleteUser(user._id).subscribe({
      next: () => {
        if (this.editing?._id === user._id) this.editing = undefined;
        this.load();
      },
      error: (e) => (this.error = errorMessage(e)),
    });
  }
}
