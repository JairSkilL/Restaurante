import type { Request, Response } from 'express';
import { Order } from '../models/Order';
import { orderNumber } from '../utils/orders';

// Todos los pedidos activos, del más antiguo al más reciente (pantalla de cocina)
export async function activeOrders(_req: Request, res: Response) {
  const orders = await Order.find({ status: { $in: ['pendiente', 'confirmado', 'en_preparacion', 'listo'] } })
    .populate('customer', 'name')
    .populate('mesa_id', 'numero')
    .sort({ createdAt: 1 });
  res.json(await Promise.all(orders.map(async (o) => ({ ...o.toJSON(), number: await orderNumber(o._id) }))));
}
