import { Schema, model } from 'mongoose';

export const ROLES = ['admin', 'mozo', 'cocina', 'cliente'] as const;
export type Role = (typeof ROLES)[number];
export const STAFF_ROLES: Role[] = ['admin', 'mozo', 'cocina'];

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    // Único pero opcional: el índice sparse ignora a los usuarios sin celular
    phone: { type: String, unique: true, sparse: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ROLES, default: 'cliente', required: true },
    active: { type: Boolean, default: true },
    mustChangePassword: { type: Boolean, default: false },
    // Al cerrar sesión se incrementa y los tokens anteriores dejan de valer
    tokenVersion: { type: Number, default: 0 },
  },
  { timestamps: true },
);

export const User = model('User', userSchema);
