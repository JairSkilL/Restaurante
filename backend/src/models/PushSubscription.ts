import { Schema, model } from 'mongoose';

const subscriptionSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    endpoint: { type: String, required: true, unique: true },
    // Preferencias de aviso de este dispositivo
    sound: { type: Boolean, default: true },
    vibrate: { type: Boolean, default: true },
    keys: { p256dh: { type: String, required: true }, auth: { type: String, required: true } },
  },
  { timestamps: true },
);

export const PushSubscription = model('PushSubscription', subscriptionSchema);
