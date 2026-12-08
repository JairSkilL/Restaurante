import type { Request, Response } from 'express';
import { Mesa } from '../models/Mesa';
import { Order } from '../models/Order';
import { HttpError } from '../utils/HttpError';
import { audit } from '../utils/audit';
import { emit } from '../utils/events';
import { code, notifyAdmins } from '../utils/notifications';
import { orderNumber, proofUrl, saveProof } from '../utils/orders';
import { notifyUser } from '../utils/push';
import { objectId, yapeSchema } from '../utils/schemas';
import { codeOf } from './order.controller';

const STAFF = ['admin', 'mozo', 'cocina'] as const;

async function findPayableOrder(req: Request) {
  const order = await Order.findById(objectId.parse(req.params.id));
  if (!order) throw new HttpError(404, 'Pedido no encontrado');
  if (order.status === 'cancelado') throw new HttpError(409, 'El pedido está cancelado');
  if (order.estado_pago === 'verificado') throw new HttpError(409, 'El pedido ya está pagado');
  return order;
}

// Cuando no quedan consumos sin pagar, la mesa vuelve a quedar libre
export async function releaseMesaIfSettled(mesaId: unknown) {
  if (!mesaId) return;
  const open = await Order.exists({
    mesa_id: mesaId,
    estado_pago: { $ne: 'verificado' },
    status: { $ne: 'cancelado' },
  });
  if (open) return;
  const result = await Mesa.updateOne(
    { _id: mesaId, estado: { $in: ['ocupada', 'por_cobrar'] } },
    { estado: 'libre', $unset: { ocupadaDesde: 1 } },
  );
  if (result.modifiedCount) emit('mesa:updated', { mesaId: String(mesaId) }, { roles: [...STAFF] });
}

async function announce(orderId: string, status: string, customerId?: unknown) {
  emit(
    'order:updated',
    { orderId, status },
    { roles: [...STAFF], userIds: customerId ? [String(customerId)] : [] },
  );
}

// El mozo cobra una mesa con Yape: el comprobante queda pendiente de verificación
export async function payYape(req: Request, res: Response) {
  const { comprobante } = yapeSchema.parse(req.body);
  const order = await findPayableOrder(req);
  if (order.type !== 'mesa') throw new HttpError(400, 'Este cobro es solo para pedidos de mesa');

  await saveProof(order._id, comprobante);
  order.paymentMethod = 'yape';
  order.comprobante_pago = proofUrl(order._id);
  await order.save();

  if (order.mesa_id) {
    await Mesa.updateOne({ _id: order.mesa_id, estado: 'ocupada' }, { estado: 'por_cobrar' });
    emit('mesa:updated', { mesaId: String(order.mesa_id) }, { roles: [...STAFF] });
  }
  await announce(order.id, order.status);
  void notifyAdmins({
    type: 'pago_pendiente', severity: 'warning', title: `Pago por verificar del pedido ${code(await orderNumber(order._id))}`,
    message: `Yape · S/ ${order.total.toFixed(2)}`, entity: 'Order', entityId: order.id,
  });
  audit(req.user!.id, 'order.payment_yape_submitted', 'Order', order.id);
  res.json(order);
}

// El mozo recibe efectivo: queda pagado y la mesa se libera si no hay más consumos
export async function payCash(req: Request, res: Response) {
  const order = await findPayableOrder(req);
  if (order.type !== 'mesa') throw new HttpError(400, 'Este cobro es solo para pedidos de mesa');

  order.paymentMethod = 'efectivo';
  order.estado_pago = 'verificado';
  order.pagoVerificadoPor = req.user!.id as unknown as typeof order.pagoVerificadoPor;
  order.pagoVerificadoAt = new Date();
  await order.save();

  await releaseMesaIfSettled(order.mesa_id);
  await announce(order.id, order.status);
  audit(req.user!.id, 'order.payment_cash', 'Order', order.id, { total: order.total });
  res.json(order);
}

// El administrador confirma que el pago llegó (botón "Confirmar Pago")
export async function confirmPayment(req: Request, res: Response) {
  const order = await findPayableOrder(req);
  const needsProof = order.paymentMethod === 'yape' || order.paymentMethod === 'transferencia';
  if (needsProof && !order.comprobante_pago) {
    throw new HttpError(409, 'El pedido no tiene comprobante de pago', 'NO_PROOF');
  }

  order.estado_pago = 'verificado';
  order.pagoVerificadoPor = req.user!.id as unknown as typeof order.pagoVerificadoPor;
  order.pagoVerificadoAt = new Date();
  await order.save();

  await releaseMesaIfSettled(order.mesa_id);
  await announce(order.id, order.status, order.customer);
  audit(req.user!.id, 'order.payment_confirmed', 'Order', order.id, { total: order.total });
  if (order.customer) {
    const number = await orderNumber(order._id);
    void notifyUser(String(order.customer), {
      title: 'Restaurante',
      body: `Confirmamos el pago de tu pedido ${codeOf(number)}.`,
      url: `/pedidos/${order.id}`,
    });
  }
  res.json(order);
}
