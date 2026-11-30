import type { Request, Response } from 'express';
import { randomInt } from 'node:crypto';
import bcrypt from 'bcrypt';
import { AuditLog } from '../models/AuditLog';
import { User } from '../models/User';
import { HttpError } from '../utils/HttpError';
import { audit } from '../utils/audit';
import { adminUsersQuery, objectId, userStatusSchema } from '../utils/schemas';

const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Sin letras ambiguas (0/O, 1/l/I) para dictar la clave por teléfono
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
const temporaryPassword = () => Array.from({ length: 10 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');

// Se puede buscar por nombre, correo o celular
export async function listUsers(req: Request, res: Response) {
  const { q } = adminUsersQuery.parse(req.query);
  const filter = q
    ? {
        $or: ['name', 'email', 'phone'].map((field) => ({
          [field]: { $regex: escapeRegex(q), $options: 'i' },
        })),
      }
    : {};
  res.json(
    await User.find(filter)
      .select('name email phone role active mustChangePassword createdAt')
      .sort({ createdAt: -1 })
      .limit(200),
  );
}

function targetId(req: Request) {
  const id = objectId.parse(req.params.id).toLowerCase();
  if (id === req.user!.id) throw new HttpError(400, 'No puedes hacerlo con tu propia cuenta');
  return id;
}

// La clave temporal se devuelve una sola vez y solo se guarda su hash
export async function resetPassword(req: Request, res: Response) {
  const id = targetId(req);
  const user = await User.findById(id);
  if (!user) throw new HttpError(404, 'Usuario no encontrado');

  const password = temporaryPassword();
  user.passwordHash = await bcrypt.hash(password, 12);
  user.mustChangePassword = true;
  user.tokenVersion += 1; // cierra las sesiones abiertas
  await user.save();

  audit(req.user!.id, 'user.reset_password', 'User', id);
  res.json({
    temporaryPassword: password,
    user: { id, name: user.name, email: user.email, phone: user.phone },
  });
}

export async function setStatus(req: Request, res: Response) {
  const id = targetId(req);
  const { active } = userStatusSchema.parse(req.body);
  const user = await User.findByIdAndUpdate(
    id,
    { active, ...(!active && { $inc: { tokenVersion: 1 } }) },
    { new: true },
  );
  if (!user) throw new HttpError(404, 'Usuario no encontrado');
  audit(req.user!.id, active ? 'user.activated' : 'user.deactivated', 'User', id);
  res.json({ id, active: user.active });
}

export async function listAudit(req: Request, res: Response) {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = 30;
  const [data, total] = await Promise.all([
    AuditLog.find()
      .populate('userId', 'name role')
      .sort({ timestamp: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    AuditLog.countDocuments(),
  ]);
  res.json({ data, total, page, pages: Math.ceil(total / limit) });
}
