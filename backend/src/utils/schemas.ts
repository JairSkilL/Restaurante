import { z } from 'zod';
import { CATEGORIES } from '../models/Product';
import { ROLES } from '../models/User';
import { MESA_ESTADOS } from '../models/Mesa';
import { MOVEMENT_TYPES } from '../models/InventoryMovement';
import { ORDER_STATUSES } from './orderStatus';

export const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Identificador no válido');

const email = z.string().trim().toLowerCase().email('Correo no válido');

// bcrypt solo procesa los primeros 72 bytes de la contraseña
const password = z
  .string()
  .min(8, 'Mínimo 8 caracteres')
  .refine((v) => Buffer.byteLength(v) <= 72, 'Contraseña demasiado larga');

// Celular peruano: 9 dígitos que empiezan con 9 (acepta +51 y espacios)
export const normalizePhone = (value: string) => {
  const digits = value.replace(/[\s\-+()]/g, '');
  return digits.length === 11 && digits.startsWith('51') ? digits.slice(2) : digits;
};
const phone = z
  .string()
  .trim()
  .transform(normalizePhone)
  .refine((v) => /^9\d{8}$/.test(v), 'Celular no válido (9 dígitos que empiezan con 9)');
const optionalPhone = z.preprocess((v) => (v === '' || v === null ? undefined : v), phone.optional());

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email,
  phone: optionalPhone,
  password,
});

export const loginSchema = z
  .object({ email: email.optional(), phone: optionalPhone, password: z.string().min(1).max(200) })
  .refine((d) => d.email || d.phone, { message: 'Ingresa tu correo o tu celular', path: ['email'] });

export const changeTempPasswordSchema = z.object({ newPassword: password });

// Imagen del comprobante: JPG, PNG o WebP en base64 (la web la comprime antes de enviarla)
export const imageDataUrl = z
  .string()
  .regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/, 'La imagen debe ser JPG, PNG o WebP')
  .max(1_500_000, 'La imagen es demasiado pesada');

export const productSchema = z.object({
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(500).optional(),
  price: z.number().min(0.1).max(10000),
  category: z.enum(CATEGORIES),
  imageUrl: z.union([z.string().url().startsWith('https://'), z.literal('')]).optional(),
  available: z.boolean().optional(),
  tag: z.enum(['', 'mas_vendido', 'recomendado', 'nuevo']).optional(),
  stockMinimo: z.number().min(0).max(100000).optional(),
  unit: z.string().trim().min(1).max(20).optional(),
  isStockTracked: z.boolean().optional(),
});

export const productQuerySchema = z.object({
  search: z.string().trim().max(60).optional(),
  category: z.enum(CATEGORIES).optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

const orderItems = z
  .array(z.object({ productId: objectId, quantity: z.number().int().min(1).max(50) }))
  .min(1, 'El pedido está vacío')
  .max(30);

// Pedido del cliente (web)
export const orderSchema = z
  .object({
    items: orderItems,
    type: z.enum(['delivery', 'recojo']),
    address: z.string().trim().max(200).default(''),
    notes: z.string().trim().max(300).default(''),
    reference: z.string().trim().max(200).default(''),
    lat: z.number().min(-90).max(90).optional(),
    lng: z.number().min(-180).max(180).optional(),
    paymentMethod: z.enum(['efectivo', 'yape']),
    comprobante: imageDataUrl.optional(),
  })
  .refine((o) => o.type !== 'delivery' || o.address.length >= 5, {
    message: 'La dirección es obligatoria para delivery',
    path: ['address'],
  })
  .refine((o) => o.type !== 'delivery' || (o.lat !== undefined && o.lng !== undefined), {
    message: 'Ubica tu dirección en el mapa',
    path: ['address'],
  })
  .refine((o) => o.paymentMethod !== 'yape' || o.comprobante, {
    message: 'Adjunta la imagen del pago con Yape',
    path: ['comprobante'],
  });

// Pedido tomado por el mozo (nunca delivery ni recojo)
export const mesaOrderSchema = z.object({
  mesaId: objectId,
  items: orderItems,
  notes: z.string().trim().max(300).default(''),
});

export const mesaEstadoSchema = z.object({ estado: z.enum(MESA_ESTADOS) });
export const yapeSchema = z.object({ comprobante: imageDataUrl });

export const orderQuerySchema = z.object({
  status: z.enum(ORDER_STATUSES).optional(),
  type: z.enum(['delivery', 'recojo', 'mesa']).optional(),
  estado_pago: z.enum(['pendiente', 'verificado']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

export const statusSchema = z.object({ status: z.enum(ORDER_STATUSES) });

export const userUpdateSchema = z
  .object({
    name: z.string().trim().min(2).max(80),
    role: z.enum(ROLES),
    active: z.boolean(),
  })
  .partial();

export const userStatusSchema = z.object({ active: z.boolean() });
export const adminUsersQuery = z.object({ q: z.string().trim().max(60).optional() });

export const inventoryAdjustSchema = z
  .object({
    productId: objectId,
    type: z.enum(MOVEMENT_TYPES),
    quantity: z.number().min(0).max(1000000),
    reason: z.string().trim().min(3, 'Indica el motivo').max(200),
  })
  .refine((d) => d.type === 'ajuste' || d.quantity > 0, {
    message: 'La cantidad debe ser mayor que cero',
    path: ['quantity'],
  });

export const inventoryQuerySchema = z.object({
  search: z.string().trim().max(60).optional(),
  lowStock: z.enum(['true', 'false']).optional(),
  tracked: z.enum(['true', 'false']).optional(),
  productId: objectId.optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const quoteSchema = z
  .object({
    address: z.string().trim().min(5).max(200).optional(),
    lat: z.number().min(-90).max(90).optional(),
    lng: z.number().min(-180).max(180).optional(),
  })
  .refine((q) => q.address || (q.lat !== undefined && q.lng !== undefined), {
    message: 'Indica una dirección o una ubicación',
  });

export const pushSubscriptionSchema = z.object({
  endpoint: z.string().url().max(1000),
  keys: z.object({ p256dh: z.string().min(1).max(200), auth: z.string().min(1).max(100) }),
  sound: z.boolean().optional(),
  vibrate: z.boolean().optional(),
});

export const pushPreferencesSchema = z.object({
  endpoint: z.string().url().max(1000),
  sound: z.boolean(),
  vibrate: z.boolean(),
});
