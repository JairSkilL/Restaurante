import { Schema, model } from 'mongoose';

export const NOTIFICATION_TYPES = [
  'pedido_nuevo',
  'pedido_cancelado',
  'pedido_listo',
  'cuenta_solicitada',
  'stock_bajo',
  'pago_pendiente',
] as const;
export const SEVERITIES = ['info', 'success', 'warning', 'danger'] as const;

// Aviso para el administrador generado por un hecho real del sistema.
// Se guarda el historial; "leída" se controla por administrador (readBy).
const notificationSchema = new Schema(
  {
    type: { type: String, enum: NOTIFICATION_TYPES, required: true },
    severity: { type: String, enum: SEVERITIES, default: 'info' },
    title: { type: String, required: true },
    message: { type: String, default: '' },
    entity: { type: String },
    entityId: { type: String },
    readBy: [{ type: Schema.Types.ObjectId, ref: 'User' }],
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
notificationSchema.index({ createdAt: -1 });

export const Notification = model('Notification', notificationSchema);
