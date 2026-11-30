import { HttpErrorResponse } from '@angular/common/http';

// El backend responde { success:false, error:{ code, message, details } }
export function errorMessage(error: HttpErrorResponse): string {
  if (error.status === 0) return 'No se pudo conectar con el servidor';
  return error.error?.error?.message ?? error.error?.message ?? 'Ocurrió un error';
}

export const errorCode = (error: HttpErrorResponse): string | undefined => error.error?.error?.code;
