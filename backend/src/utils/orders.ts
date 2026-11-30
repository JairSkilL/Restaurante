import type { Types } from 'mongoose';
import { Order } from '../models/Order';
import { Product } from '../models/Product';
import { Proof } from '../models/Proof';
import { HttpError } from './HttpError';
import { moveStock } from './inventory';
import { calculateTotal } from './orderStatus';

// Número correlativo según el orden de registro (la aplicación no elimina pedidos)
export const orderNumber = (id: unknown) => Order.countDocuments({ _id: { $lte: id as Types.ObjectId } });

export const proofUrl = (orderId: unknown) => `/api/orders/${orderId}/comprobante`;

export async function saveProof(orderId: unknown, dataUrl: string) {
  await Proof.updateOne({ orderId }, { $set: { dataUrl } }, { upsert: true });
}

interface PlaceOrderInput {
  items: { productId: string; quantity: number }[];
  userId: string;
  fields: Record<string, unknown>;
  deliveryFee?: number;
  proof?: string;
}

// Crea el pedido con precios de la base de datos y descuenta el stock de los platos controlados.
// Si algo falla a la mitad, devuelve el stock ya descontado.
export async function placeOrder({ items, userId, fields, deliveryFee = 0, proof }: PlaceOrderInput) {
  const ids = items.map((i) => i.productId.toLowerCase());
  if (new Set(ids).size !== ids.length) throw new HttpError(400, 'Hay platos repetidos');

  const products = await Product.find({ _id: { $in: ids }, available: true });
  const byId = new Map(products.map((p) => [p.id as string, p]));

  const detail = items.map(({ productId, quantity }) => {
    const product = byId.get(productId.toLowerCase());
    if (!product) throw new HttpError(400, 'Uno de los platos ya no está disponible', 'PRODUCT_UNAVAILABLE');
    return { product: product._id, name: product.name, price: product.price, quantity, tracked: product.isStockTracked };
  });

  const total = Math.round((calculateTotal(detail) + deliveryFee) * 100) / 100;
  const order = new Order({
    ...fields,
    items: detail.map(({ product, name, price, quantity }) => ({ product, name, price, quantity })),
    total,
    deliveryFee,
  });
  if (proof) order.comprobante_pago = proofUrl(order._id);

  const discounted: { productId: string; quantity: number }[] = [];
  try {
    for (const line of detail.filter((d) => d.tracked)) {
      const productId = String(line.product);
      await moveStock({ productId, type: 'salida', quantity: line.quantity, reason: `Pedido ${order._id}`, userId });
      discounted.push({ productId, quantity: line.quantity });
    }
    await order.save();
    if (proof) await saveProof(order._id, proof);
  } catch (error) {
    for (const d of discounted) {
      await moveStock({ ...d, type: 'entrada', reason: `Reversión del pedido ${order._id}`, userId }).catch(() => undefined);
    }
    await Order.deleteOne({ _id: order._id }).catch(() => undefined);
    throw error;
  }
  return order;
}

// Al cancelar un pedido, el stock vuelve al inventario
export async function restoreStock(order: { _id: unknown; items: { product: unknown; quantity: number }[] }, userId?: string) {
  const tracked = await Product.find({
    _id: { $in: order.items.map((i) => i.product) },
    isStockTracked: true,
  }).select('_id');
  const trackedIds = new Set(tracked.map((p) => p.id as string));
  for (const item of order.items) {
    const productId = String(item.product);
    if (trackedIds.has(productId)) {
      await moveStock({ productId, type: 'entrada', quantity: item.quantity, reason: `Cancelación del pedido ${order._id}`, userId });
    }
  }
}
