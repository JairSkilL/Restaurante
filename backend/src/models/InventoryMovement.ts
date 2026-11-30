import { Schema, model } from 'mongoose';

export const MOVEMENT_TYPES = ['entrada', 'salida', 'ajuste'] as const;

const movementSchema = new Schema({
  productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
  type: { type: String, enum: MOVEMENT_TYPES, required: true },
  quantity: { type: Number, required: true, min: 0 },
  reason: { type: String, required: true, trim: true, maxlength: 200 },
  userId: { type: Schema.Types.ObjectId, ref: 'User' },
  date: { type: Date, default: Date.now, index: true },
  previousStock: { type: Number, required: true },
  newStock: { type: Number, required: true },
});

export const InventoryMovement = model('InventoryMovement', movementSchema);
