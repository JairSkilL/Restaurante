import { HttpErrorResponse, HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, map, throwError } from 'rxjs';
import { environment } from '../environments/environment';
import { AuthService } from './auth.service';
import { errorCode } from './error-message';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  // El token solo se envía a nuestra API
  const token = req.url.startsWith(`${environment.apiUrl}/`) ? auth.token : null;
  const request = token
    ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
    : req;

  return next(request).pipe(
    // Quita el sobre estándar { success, data, error } para que el resto del código reciba solo "data"
    map((event) => {
      if (
        event instanceof HttpResponse &&
        event.body &&
        typeof event.body === 'object' &&
        'success' in (event.body as object) &&
        'data' in (event.body as object)
      ) {
        return event.clone({ body: (event.body as { data: unknown }).data });
      }
      return event;
    }),
    catchError((error: HttpErrorResponse) => {
      if (token && error.status === 401) auth.clear();
      if (token && errorCode(error) === 'PASSWORD_CHANGE_REQUIRED') router.navigate(['/cambiar-clave']);
      return throwError(() => error);
    }),
  );
};
