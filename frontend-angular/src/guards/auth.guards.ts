import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Role } from '../app/models';
import { AuthService } from '../services/auth.service';

// Protege la navegación; la seguridad real la aplica el backend en cada petición
export const roleGuard =
  (...roles: Role[]): CanActivateFn =>
  () => {
    const auth = inject(AuthService);
    const router = inject(Router);
    if (!auth.isStaff) return router.createUrlTree(['/login']);
    if (auth.mustChangePassword) return router.createUrlTree(['/cambiar-clave']);
    return auth.hasRole(...roles) || router.createUrlTree([auth.home]);
  };

export const adminGuard = roleGuard('admin');

export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  if (!auth.isStaff) return true;
  return inject(Router).createUrlTree([auth.mustChangePassword ? '/cambiar-clave' : auth.home]);
};

// Solo con sesión y clave temporal pendiente
export const passwordChangeGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (!auth.isStaff) return router.createUrlTree(['/login']);
  return auth.mustChangePassword || router.createUrlTree([auth.home]);
};
