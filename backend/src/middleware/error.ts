import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import { HttpError } from '../utils/HttpError';
import { codeFor, errorBody } from '../utils/response';

export const notFound: RequestHandler = (_req, res) => {
  res.status(404).json(errorBody('NOT_FOUND', 'Ruta no encontrada'));
};

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof ZodError) {
    const details = err.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
    res.status(400).json(errorBody('VALIDATION_ERROR', details.map((d) => `${d.field}: ${d.message}`).join('. '), details));
    return;
  }
  if (err instanceof HttpError) {
    res.status(err.status).json(errorBody(err.code ?? codeFor(err.status), err.message, err.details));
    return;
  }
  if (err?.code === 11000) {
    res.status(409).json(errorBody('DUPLICATE', 'El registro ya existe'));
    return;
  }
  if (err?.type === 'entity.parse.failed') {
    res.status(400).json(errorBody('BAD_JSON', 'JSON mal formado'));
    return;
  }
  if (err?.type === 'entity.too.large') {
    res.status(413).json(errorBody('PAYLOAD_TOO_LARGE', 'La solicitud es demasiado grande'));
    return;
  }
  console.error(err);
  res.status(500).json(errorBody('INTERNAL_ERROR', 'Error interno del servidor'));
};
