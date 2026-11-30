import { Schema, model } from 'mongoose';
import { ORDER_STATUSES } from '../utils/orderStatus';

// Se guarda nombre y precio del momento: el historial no cambia si se edita el plato
const itemSchema = new Schema(
  {
    product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    name: { type: String, required: true },
    price: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
  },
  { _id: false },
);

const orderSchema = new Schema(
  {
    // Los pedidos de mesa no tienen cliente: los registra el mozo (createdBy)
    customer: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    items: { type: [itemSchema], required: true },
    // Incluye el costo de delivery
    total: { type: Number, required: true, min: 0 },
    status: { type: String, enum: ORDER_STATUSES, default: 'pendiente', required: true },
    // tipo_pedido
    type: { type: String, enum: ['delivery', 'recojo', 'mesa'], required: true, index: true },
    mesa_id: { type: Schema.Types.ObjectId, ref: 'Mesa' },
    address: { type: String, trim: true, default: '' },
    reference: { type: String, trim: true, maxlength: 200, default: '' },
    lat: { type: Number },
    lng: { type: Number },
    deliveryFee: { type: Number, default: 0, min: 0 },
    deliveryDistance: { type: Number, min: 0 },
    // Sin valor por defecto: los pedidos anteriores no registraron método de pago
    paymentMethod: { type: String, enum: ['efectivo', 'yape', 'transferencia'] },
    estado_pago: { type: String, enum: ['pendiente', 'verificado'], default: 'pendiente', index: true },
    // Ruta para consultar la imagen; la imagen vive en la colección Proof
    comprobante_pago: { type: String, default: '' },
    pagoVerificadoPor: { type: Schema.Types.ObjectId, ref: 'User' },
    pagoVerificadoAt: { type: Date },
    notes: { type: String, trim: true, maxlength: 300, default: '' },
  },
  { timestamps: true },
);

export const Order = model('Order', orderSchema);
