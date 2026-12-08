import type { Request, Response } from 'express';
import { Mesa } from '../models/Mesa';
import { Order } from '../models/Order';
import { Product } from '../models/Product';
import { User } from '../models/User';
import { orderNumber } from '../utils/orders';
import {
  bucketKey, buckets, compareWindow, limaDay, pctChange, resolvePeriod, type Granularity, type Range,
} from '../utils/period';

const MINUTE = 60 * 1000;
const STATUSES = ['pendiente', 'confirmado', 'en_preparacion', 'listo', 'entregado', 'cancelado'] as const;
const money = (n: number) => Math.round(n * 100) / 100;

interface Totals {
  byStatus: Record<string, number>;
  orders: number;
  delivered: number;
  cancelled: number;
  sales: number; // solo pedidos entregados
  avgTicket: number;
}

// Todo se consulta por fecha de pedido (createdAt) sobre el historial completo: nada se borra ni se reinicia
async function totalsFor(start: Date, end: Date): Promise<Totals> {
  const rows = await Order.aggregate([
    { $match: { createdAt: { $gte: start, $lt: end } } },
    { $group: { _id: '$status', count: { $sum: 1 }, total: { $sum: '$total' } } },
  ]);
  const byStatus: Record<string, number> = Object.fromEntries(STATUSES.map((s) => [s, 0]));
  let orders = 0;
  for (const row of rows) {
    byStatus[row._id] = row.count;
    orders += row.count;
  }
  const delivered = byStatus.entregado;
  const sales = rows.find((r) => r._id === 'entregado')?.total ?? 0;
  return {
    byStatus,
    orders,
    delivered,
    cancelled: byStatus.cancelado,
    sales: money(sales),
    avgTicket: delivered ? money(sales / delivered) : 0,
  };
}

// Ventas efectivas (solo entregados) por intervalo, con los intervalos vacíos en cero
async function seriesFor(start: Date, end: Date, range: Range): Promise<number[]> {
  const list = buckets(range);
  const gran: Granularity = range.granularity;
  const rows = await Order.aggregate([
    { $match: { status: 'entregado', createdAt: { $gte: start, $lt: end } } },
    {
      $group: {
        _id: {
          $dateToString: { format: gran === 'hour' ? '%H' : '%Y-%m-%d', date: '$createdAt', timezone: 'America/Lima' },
        },
        sales: { $sum: '$total' },
      },
    },
  ]);
  const sums = new Map<string, number>();
  for (const row of rows) {
    const key = gran === 'hour' ? row._id : bucketKey(row._id, gran);
    sums.set(key, (sums.get(key) ?? 0) + row.sales);
  }
  return list.map((b) => money(sums.get(b.key) ?? 0));
}

export async function getSummary(req: Request, res: Response) {
  const now = Date.now();
  const range = resolvePeriod(
    { period: String(req.query.period ?? ''), from: String(req.query.from ?? ''), to: String(req.query.to ?? '') },
    now,
  );
  const { previous, start: prevStart, end: prevEnd } = compareWindow(range, now);

  const [current, before, series, prevSeries, users, products, recent, topDishes, lowStock, pendingPayments, longTables] =
    await Promise.all([
      totalsFor(range.start, range.end),
      totalsFor(prevStart, prevEnd),
      seriesFor(range.start, range.end, range),
      seriesFor(previous.start, previous.end, previous),
      User.countDocuments(),
      Product.countDocuments(),
      Order.find().populate('customer', 'name').populate('mesa_id', 'numero').sort({ createdAt: -1 }).limit(8),
      Order.aggregate([
        { $match: { status: 'entregado', createdAt: { $gte: range.start, $lt: range.end } } },
        { $unwind: '$items' },
        { $group: { _id: '$items.name', quantity: { $sum: '$items.quantity' } } },
        { $sort: { quantity: -1, _id: 1 } },
        { $limit: 5 },
      ]),
      Product.find({ isStockTracked: true, $expr: { $lte: ['$stock', '$stockMinimo'] } })
        .select('name stock stockMinimo unit')
        .sort({ stock: 1 })
        .limit(20),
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
      Mesa.find({ estado: { $in: ['ocupada', 'por_cobrar'] }, ocupadaDesde: { $lt: new Date(now - 120 * MINUTE) } })
        .select('numero estado ocupadaDesde')
        .sort({ ocupadaDesde: 1 }),
    ]);

  const labels = buckets(range);
  const recentOrders = await Promise.all(
    recent.map(async (o) => ({
      _id: o.id,
      number: await orderNumber(o._id),
      type: o.type,
      mesa: (o.mesa_id as unknown as { numero?: number } | null)?.numero ?? null,
      customer: (o.customer as unknown as { name?: string } | null)?.name ?? null,
      status: o.status,
      total: o.total,
      createdAt: o.createdAt,
    })),
  );

  res.json({
    range: {
      period: range.period,
      from: range.startDay,
      to: range.endDay,
      today: limaDay(now),
      granularity: range.granularity,
      previousFrom: previous.startDay,
      previousTo: previous.endDay,
    },
    users,
    products,
    totals: current,
    previous: before,
    changes: {
      orders: pctChange(current.orders, before.orders),
      sales: pctChange(current.sales, before.sales),
      avgTicket: pctChange(current.avgTicket, before.avgTicket),
      cancelled: pctChange(current.cancelled, before.cancelled),
    },
    chart: {
      labels: labels.map((b) => b.label),
      keys: labels.map((b) => b.key),
      sales: series,
      previous: labels.map((_, i) => prevSeries[i] ?? null),
    },
    recent: recentOrders,
    topDishes: topDishes.map((d) => ({ name: d._id, quantity: d.quantity })),
    alerts: {
      lowStock: lowStock.map((p) => ({ _id: p.id, name: p.name, stock: p.stock, stockMinimo: p.stockMinimo, unit: p.unit })),
      pendingPayments: pendingPayments.map((o) => ({ _id: o.id, total: o.total, createdAt: o.createdAt, type: o.type })),
      longTables: longTables.map((m) => ({ _id: m.id, numero: m.numero, estado: m.estado, ocupadaDesde: m.ocupadaDesde })),
    },
  });
}
