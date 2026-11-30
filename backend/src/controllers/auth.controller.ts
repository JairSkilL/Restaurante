import type { Request, Response } from 'express';
import bcrypt from 'bcrypt';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { env } from '../config/env';
import { User } from '../models/User';
import { HttpError } from '../utils/HttpError';
import { audit } from '../utils/audit';
import { changeTempPasswordSchema, loginSchema, registerSchema } from '../utils/schemas';

interface SessionInput {
  _id?: unknown;
  id?: string;
  name: string;
  email: string;
  phone?: string | null;
  role: string;
  mustChangePassword?: boolean;
  tokenVersion: number;
}

function session(user: SessionInput) {
  const id = user.id ?? (user._id ? String(user._id) : '');
  const token = jwt.sign({ ver: user.tokenVersion }, env.jwtSecret, {
    subject: id,
    expiresIn: env.jwtExpiresIn as SignOptions['expiresIn'],
    algorithm: 'HS256',
  });
  const { name, email, role } = user;
  return {
    token,
    user: { id, name, email, phone: user.phone ?? undefined, role, mustChangePassword: Boolean(user.mustChangePassword) },
  };
}

export async function register(req: Request, res: Response) {
  // El esquema no admite "role": todo registro público es de tipo cliente
  const { name, email, phone, password } = registerSchema.parse(req.body);
  if (await User.exists({ email })) throw new HttpError(409, 'El correo ya está registrado');
  if (phone && (await User.exists({ phone }))) throw new HttpError(409, 'El celular ya está registrado');

  const passwordHash = await bcrypt.hash(password, 12);
  const user = await User.create({ name, email, phone, passwordHash });
  res.status(201).json(session(user));
}

// Inicia sesión con correo o con celular
export async function login(req: Request, res: Response) {
  const { email, phone, password } = loginSchema.parse(req.body);
  const user = await User.findOne(phone ? { phone } : { email }).select('+passwordHash');
  const valid = user ? await bcrypt.compare(password, user.passwordHash) : false;
  if (!user || !valid || !user.active) throw new HttpError(401, 'Credenciales incorrectas');
  res.json(session(user));
}

export async function me(req: Request, res: Response) {
  const user = await User.findById(req.user!.id).select('name email phone role mustChangePassword');
  res.json(user);
}

export async function logout(req: Request, res: Response) {
  await User.findByIdAndUpdate(req.user!.id, { $inc: { tokenVersion: 1 } });
  res.status(204).end();
}

// Cambio obligatorio después de que el administrador genera una clave temporal
export async function changeTempPassword(req: Request, res: Response) {
  const { newPassword } = changeTempPasswordSchema.parse(req.body);
  const user = await User.findById(req.user!.id).select('+passwordHash');
  if (!user) throw new HttpError(404, 'Usuario no encontrado');
  if (!user.mustChangePassword) throw new HttpError(400, 'No tienes una clave temporal pendiente', 'NO_TEMP_PASSWORD');
  if (await bcrypt.compare(newPassword, user.passwordHash)) {
    throw new HttpError(400, 'La nueva clave debe ser distinta a la temporal');
  }

  user.passwordHash = await bcrypt.hash(newPassword, 12);
  user.mustChangePassword = false;
  // Invalida el token anterior y entrega uno nuevo
  user.tokenVersion += 1;
  await user.save();
  audit(user.id, 'password.changed', 'User', user.id);
  res.json(session(user));
}
