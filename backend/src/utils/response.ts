import type { RequestHandler } from 'express';

const DEFAULT_CODES: Record<number, string> = {
  400: 'BAD_REQUEST',
  401: 'UNAUTHORIZED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
  413: 'PAYLOAD_TOO_LARGE',
  422: 'UNPROCESSABLE',
  429: 'TOO_MANY_REQUESTS',
  502: 'UPSTREAM_ERROR',
  503: 'UNAVAILABLE',
};

export const codeFor = (status: number) => DEFAULT_CODES[status] ?? 'INTERNAL_ERROR';

// Formato único de error: { success, data, error: { code, message } }
export const errorBody = (code: string, message: string, details?: unknown) => ({
  success: false,
  data: null,
  error: { code, message, ...(details !== undefined && { details }) },
});

// Toda respuesta correcta sale como { success: true, data, error: null }
export const standardResponse: RequestHandler = (_req, res, next) => {
  const original = res.json.bind(res);
  res.json = ((body: unknown) =>
    res.statusCode >= 400 ? original(body) : original({ success: true, data: body, error: null })) as typeof res.json;
  next();
};
