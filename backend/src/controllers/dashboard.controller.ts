import type { Request, Response } from 'express';
import { Mesa } from '../models/Mesa';
import { Order } from '../models/Order';
import { Product } from '../models/Product';
import { User } from '../models/User';

// Perú está en UTC-5 todo el año
function lastSevenDays(): string[] {
  const limaNow = Date.now() - 5 * 60 * 60 * 1000;
  return Array.from({ length: 7 }, (_, i) =>
    new Date(limaNow - (6 - i) * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
  );
}

const MINUTE = 60 * 1000;

export async function getSummary(_req: Request, res: Response) {
  const days = lastSevenDays();
  const since = new Date(`${days[0]}T00:00:00-05:00`);
  const now = Date.now();

  const [users, products, orders, byStatus, sales, recent, perDay, topDishes, lowStock, pendingPayments, longTables] =
    await Promise.all([
      User.countDocuments(),
      Product.countDocuments(),
      Order.countDocuments(),
      Order.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      Order.aggregate([
        { $match: { status: 'entregado' } },
        { $group: { _id: null, total: { $sum: '$total' } } },
      ]),
      Order.find().populate('customer', 'name').populate('mesa_id', 'numero').sort({ createdAt: -1 }).limit(5),
      // Pedidos no cancelados y ventas entregadas, según la fecha en que se pidieron
      Order.aggregate([
        { $match: { createdAt: { $gte: since }, status: { $ne: 'cancelado' } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'America/Lima' } },
            orders: { $sum: 1 },
            sales: { $sum: { $cond: [{ $eq: ['$status', 'entregado'] }, '$total', 0] } },
          },
        },
      ]),
      Order.aggregate([
        { $match: { status: 'entregado' } },
        { $unwind: '$items' },
        { $group: { _id: '$items.name', quantity: { $sum: '$items.quantity' } } },
        { $sort: { quantity: -1, _id: 1 } },
        { $limit: 5 },
      ]),
      // Alertas
      Product.find({ isStockTracked: true, $expr: { $lte: ['$stock', '$stockMinimo'] } })
        .select('name stock stockMinimo unit')
        .sort({ stock: 1 })
        .limit(20),
      // Pagos por Yape/transferencia sin verificar hace más de 15 minutos
      Order.find({
        estado_pago: 'pendiente',
        status: { $ne: 'cancelado' },
        paymentMethod: { $in: ['yape', 'transferencia'] },
        comprobante_pago: { $ne: '' },
        createdAt: { $lt: new Date(now - 15 * MINUTE) },
      })
        .select('total createdAt type')
        .sort({ createdAt: 1 })
        .limit(20),
      Mesa.find({
        estado: { $in: ['ocupada', 'por_cobrar'] },
        ocupadaDesde: { $lt: new Date(now - 120 * MINUTE) },
      })
        .select('numero estado ocupadaDesde')
        .sort({ ocupadaDesde: 1 }),
    ]);

  res.json({
    users,
    products,
    orders,
    sales: Math.round((sales[0]?.total ?? 0) * 100) / 100,
    byStatus: Object.fromEntries(byStatus.map((s) => [s._id, s.count])),
    recent,
    daily: days.map((date) => {
      const found = perDay.find((d) => d._id === date);
      return { date, orders: found?.orders ?? 0, sales: Math.round((found?.sales ?? 0) * 100) / 100 };
    }),
    topDishes: topDishes.map((d) => ({ name: d._id, quantity: d.quantity })),
    alerts: {
      lowStock: lowStock.map((p) => ({ _id: p.id, name: p.name, stock: p.stock, stockMinimo: p.stockMinimo, unit: p.unit })),
      pendingPayments: pendingPayments.map((o) => ({ _id: o.id, total: o.total, createdAt: o.createdAt, type: o.type })),
      longTables: longTables.map((m) => ({ _id: m.id, numero: m.numero, estado: m.estado, ocupadaDesde: m.ocupadaDesde })),
    },
  });
}
