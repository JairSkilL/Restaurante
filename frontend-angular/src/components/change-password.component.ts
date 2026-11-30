import { Component, inject } from '@angular/core';
import { NgIf } from '@angular/common';
import { AbstractControl, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { errorMessage } from '../services/error-message';

@Component({
  standalone: true,
  imports: [NgIf, ReactiveFormsModule],
  template: `
    <form class="panel auth" [formGroup]="form" (ngSubmit)="submit()">
      <h1>Crea tu nueva clave</h1>
      <p class="muted">Ingresaste con una clave temporal. Por seguridad debes cambiarla para continuar.</p>
      <label>Nueva clave
        <input type="password" formControlName="password" autocomplete="new-password" />
      </label>
      <label>Repite la clave
        <input type="password" formControlName="confirm" autocomplete="new-password" />
      </label>
      <p class="error" *ngIf="form.errors?.['mismatch'] && form.controls.confirm.dirty">Las claves no coinciden</p>
      <p class="error" *ngIf="error">{{ error }}</p>
      <button [disabled]="form.invalid || loading">Guardar clave</button>
      <p><button type="button" class="alt" (click)="auth.logout()">Cancelar y salir</button></p>
    </form>
  `,
})
export class ChangePasswordComponent {
  auth = inject(AuthService);
  private router = inject(Router);
  loading = false;
  error = '';
  form = inject(FormBuilder).nonNullable.group(
    {
      password: ['', [Validators.required, Validators.minLength(8)]],
      confirm: ['', Validators.required],
    },
    { validators: (g: AbstractControl) => (g.get('password')?.value === g.get('confirm')?.value ? null : { mismatch: true }) },
  );

  submit() {
    if (this.form.invalid) return;
    this.loading = true;
    this.error = '';
    this.auth
      .changeTempPassword(this.form.controls.password.value)
      .pipe(finalize(() => (this.loading = false)))
      .subscribe({
        next: () => this.router.navigate([this.auth.home]),
        error: (e) => (this.error = errorMessage(e)),
      });
  }
}
