import { Schema, model } from 'mongoose';

// Comprobantes de pago en una colección aparte, para no cargar las imágenes con cada pedido
const proofSchema = new Schema(
  {
    orderId: { type: Schema.Types.ObjectId, ref: 'Order', required: true, unique: true },
    dataUrl: { type: String, required: true },
  },
  { timestamps: true },
);

export const Proof = model('Proof', proofSchema);
