import type { Request, Response } from 'express';
import { Mesa } from '../models/Mesa';
import { Order } from '../models/Order';
import { HttpError } from '../utils/HttpError';
import { audit } from '../utils/audit';
import { emit } from '../utils/events';
import { code, notifyAdmins } from '../utils/notifications';
import { orderNumber, placeOrder } from '../utils/orders';
import { notifyRoles } from '../utils/push';
import { mesaEstadoSchema, mesaOrderSchema, objectId } from '../utils/schemas';

const STAFF = ['admin', 'mozo', 'cocina'] as const;

// Mapa de mesas con lo que cada una debe
export async function listMesas(_req: Request, res: Response) {
  const mesas = await Mesa.find().sort({ numero: 1 });
  const unpaid = await Order.find({
    mesa_id: { $in: mesas.map((m) => m._id) },
    estado_pago: 'pendiente',
    status: { $ne: 'cancelado' },
  })
    .select('mesa_id total status comprobante_pago paymentMethod createdAt')
    .sort({ createdAt: 1 });

  res.json(
    mesas.map((mesa) => {
      const orders = unpaid.filter((o) => String(o.mesa_id) === mesa.id);
      return {
        _id: mesa.id,
        numero: mesa.numero,
        estado: mesa.estado,
        ocupadaDesde: mesa.ocupadaDesde,
        unpaid: orders.map((o) => ({
          _id: o.id,
          total: o.total,
          status: o.status,
          proofSent: Boolean(o.comprobante_pago),
        })),
      };
    }),
  );
}

// "Enviar a Cocina": crea el pedido de mesa y deja la mesa ocupada
export async function createMesaOrder(req: Request, res: Response) {
  const { mesaId, items, notes } = mesaOrderSchema.parse(req.body);
  const mesa = await Mesa.findById(mesaId);
  if (!mesa) throw new HttpError(404, 'Mesa no encontrada');
  if (mesa.estado === 'por_cobrar') {
    throw new HttpError(409, 'La mesa está por cobrar: cóbrala o vuelve a marcarla como ocupada', 'MESA_POR_COBRAR');
  }

  const order = await placeOrder({
    items,
    userId: req.user!.id,
    fields: {
      type: 'mesa',
      mesa_id: mesa._id,
      createdBy: req.user!.id,
      notes,
      status: 'pendiente',
      estado_pago: 'pendiente',
    },
  });

  if (mesa.estado === 'libre') {
    mesa.estado = 'ocupada';
    mesa.ocupadaDesde = new Date();
    await mesa.save();
  }
  const number = await orderNumber(order._id);
  emit('order:new', { orderId: order.id, number, type: 'mesa', mesa: mesa.numero, total: order.total }, { roles: [...STAFF] });
  emit('mesa:updated', { mesaId: mesa.id }, { roles: [...STAFF] });
  void notifyRoles(['cocina'], { title: `Nuevo pedido ${code(number)} · Mesa ${mesa.numero}`, body: `${order.items.length} platos`, url: '/cocina', tag: 'pedido_nuevo' }, req.user!.id);
  void notifyAdmins({
    type: 'pedido_nuevo', severity: 'info', title: `Nuevo pedido ${code(number)} en mesa ${mesa.numero}`,
    message: `S/ ${order.total.toFixed(2)}`, entity: 'Order', entityId: order.id,
  });
  audit(req.user!.id, 'order.created_mesa', 'Order', order.id, { mesa: mesa.numero, total: order.total });
  res.status(201).json({ ...order.toJSON(), number });
}

export async function setMesaEstado(req: Request, res: Response) {
  const { estado } = mesaEstadoSchema.parse(req.body);
  const mesa = await Mesa.findById(objectId.parse(req.params.id));
  if (!mesa) throw new HttpError(404, 'Mesa no encontrada');

  // Una mesa con consumos sin pagar solo la libera el administrador
  if (estado === 'libre' && req.user!.role !== 'admin') {
    const open = await Order.exists({
      mesa_id: mesa._id,
      estado_pago: { $ne: 'verificado' },
      status: { $ne: 'cancelado' },
    });
    if (open) throw new HttpError(409, 'La mesa tiene consumos sin cobrar', 'MESA_CON_DEUDA');
  }

  const previous = mesa.estado;
  mesa.estado = estado;
  if (estado === 'libre') mesa.ocupadaDesde = undefined;
  else if (!mesa.ocupadaDesde) mesa.ocupadaDesde = new Date();
  await mesa.save();

  emit('mesa:updated', { mesaId: mesa.id }, { roles: [...STAFF] });
  if (estado === 'por_cobrar' && previous !== 'por_cobrar') {
    void notifyAdmins({
      type: 'cuenta_solicitada', severity: 'warning', title: `Mesa ${mesa.numero} solicitó la cuenta`,
      entity: 'Mesa', entityId: mesa.id,
    });
  }
  audit(req.user!.id, 'mesa.estado_changed', 'Mesa', mesa.id, { numero: mesa.numero, from: previous, to: estado });
  res.json({ _id: mesa.id, numero: mesa.numero, estado: mesa.estado, ocupadaDesde: mesa.ocupadaDesde });
}
