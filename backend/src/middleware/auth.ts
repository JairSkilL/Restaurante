import type { RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { User, type Role } from '../models/User';
import { HttpError } from '../utils/HttpError';

declare global {
  namespace Express {
    interface Request {
      user?: { id: string; role: Role; name: string };
    }
  }
}

// Con clave temporal solo se puede cambiar la clave, ver el perfil o salir
const ALLOWED_WITH_TEMP_PASSWORD = [
  '/api/auth/me',
  '/api/auth/change-temp-password',
  '/api/auth/logout',
];

export const requireAuth: RequestHandler = async (req, _res, next) => {
  const [scheme, token] = (req.headers.authorization ?? '').split(' ');
  if (scheme !== 'Bearer' || !token) throw new HttpError(401, 'Debes iniciar sesión');

  let payload: jwt.JwtPayload;
  try {
    payload = jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] }) as jwt.JwtPayload;
  } catch {
    throw new HttpError(401, 'Sesión no válida o expirada');
  }

  // El rol se lee de la base de datos para que los cambios apliquen de inmediato
  const user = await User.findById(payload.sub);
  if (!user || !user.active || user.tokenVersion !== payload.ver) {
    throw new HttpError(401, 'Sesión no válida o expirada');
  }

  if (user.mustChangePassword && !ALLOWED_WITH_TEMP_PASSWORD.includes(req.originalUrl.split('?')[0])) {
    throw new HttpError(403, 'Debes cambiar tu clave temporal', 'PASSWORD_CHANGE_REQUIRED');
  }

  req.user = { id: user.id, role: user.role as Role, name: user.name };
  next();
};

export const requireRole =
  (...roles: Role[]): RequestHandler =>
  (req, _res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      throw new HttpError(403, 'No tienes permiso para esta acción');
    }
    next();
  };

export const requireAdmin = requireRole('admin');
export const requireMozo = requireRole('admin', 'mozo'); // /api/mozos/*
export const requireCocina = requireRole('admin', 'cocina'); // /api/cocina/*
export const requireStaff = requireRole('admin', 'mozo', 'cocina');
