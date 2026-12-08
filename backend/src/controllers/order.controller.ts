import type { Request, Response } from 'express';
import { Order } from '../models/Order';
import { Proof } from '../models/Proof';
import { STAFF_ROLES, type Role } from '../models/User';
import { HttpError } from '../utils/HttpError';
import { audit } from '../utils/audit';
import { emit } from '../utils/events';
import { quote } from '../utils/delivery';
import { orderNumber, placeOrder, restoreStock } from '../utils/orders';
import { calculateTotal, canTransition, type OrderStatus } from '../utils/orderStatus';
import { code, notifyAdmins } from '../utils/notifications';
import { notifyRoles, notifyUser } from '../utils/push';
import { objectId, orderQuerySchema, orderSchema, statusSchema } from '../utils/schemas';

const isStaff = (role: Role) => STAFF_ROLES.includes(role);

const STATUS_MESSAGES: Record<OrderStatus, (code: string) => string> = {
  pendiente: (c) => `Recibimos tu pedido ${c}.`,
  confirmado: (c) => `Tu pedido ${c} fue confirmado.`,
  en_preparacion: (c) => `Tu pedido ${c} está en preparación.`,
  listo: (c) => `Tu pedido ${c} está listo.`,
  entregado: (c) => `Tu pedido ${c} fue entregado. ¡Buen provecho!`,
  cancelado: (c) => `Tu pedido ${c} fue cancelado.`,
};

export const codeOf = (number: number) => `#${String(number).padStart(3, '0')}`;

// Pedido del cliente desde la web
export async function createOrder(req: Request, res: Response) {
  const body = orderSchema.parse(req.body);
  let fee = 0;
  const delivery: Record<string, unknown> = {};
  if (body.type === 'delivery') {
    // El costo se recalcula en el servidor: el precio del navegador no se usa
    const q = await quote({ lat: body.lat, lng: body.lng });
    fee = q.fee;
    Object.assign(delivery, { lat: body.lat, lng: body.lng, deliveryDistance: q.distanceMeters });
  }

  const order = await placeOrder({
    items: body.items,
    userId: req.user!.id,
    deliveryFee: fee,
    proof: body.comprobante,
    fields: {
      customer: req.user!.id,
      createdBy: req.user!.id,
      type: body.type,
      address: body.type === 'delivery' ? body.address : '',
      reference: body.type === 'delivery' ? body.reference : '',
      notes: body.notes,
      paymentMethod: body.paymentMethod,
      estado_pago: 'pendiente',
      ...delivery,
    },
  });

  const number = await orderNumber(order._id);
  emit('order:new', { orderId: order.id, number, type: order.type, total: order.total }, { roles: ['admin', 'mozo', 'cocina'] });
  audit(req.user!.id, 'order.created', 'Order', order.id, { total: order.total, type: order.type });
  void notifyRoles(['cocina'], { title: `Nuevo pedido ${code(number)}`, body: `${order.type === 'delivery' ? 'Delivery' : 'Recojo'} · ${order.items.length} platos`, url: '/cocina', tag: 'pedido_nuevo' });
  void notifyAdmins({
    type: 'pedido_nuevo',
    severity: 'info',
    title: `Nuevo pedido ${code(number)}`,
    message: `${order.type === 'delivery' ? 'Delivery' : 'Recojo'} · S/ ${order.total.toFixed(2)}`,
    entity: 'Order',
    entityId: order.id,
  });
  if (order.paymentMethod === 'yape') {
    void notifyAdmins({
      type: 'pago_pendiente',
      severity: 'warning',
      title: `Pago por verificar del pedido ${code(number)}`,
      message: `Yape · S/ ${order.total.toFixed(2)}`,
      entity: 'Order',
      entityId: order.id,
    });
  }
  res.status(201).json({ ...order.toJSON(), number });
}

// El cliente ve solo sus pedidos; el personal ve todos
export async function listOrders(req: Request, res: Response) {
  const { status, type, estado_pago, page, limit } = orderQuerySchema.parse(req.query);
  const filter: Record<string, unknown> = {};
  if (!isStaff(req.user!.role)) filter.customer = req.user!.id;
  if (status) filter.status = status;
  if (type) filter.type = type;
  if (estado_pago) filter.estado_pago = estado_pago;

  const [data, total] = await Promise.all([
    Order.find(filter)
      .populate('customer', 'name email phone')
      .populate('mesa_id', 'numero')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Order.countDocuments(filter),
  ]);
  const numbered = await Promise.all(
    data.map(async (order) => ({ ...order.toJSON(), number: await orderNumber(order._id) })),
  );
  res.json({ data: numbered, total, page, pages: Math.ceil(total / limit) });
}

export function ownFilter(req: Request) {
  const id = objectId.parse(req.params.id);
  return isStaff(req.user!.role) ? { _id: id } : { _id: id, customer: req.user!.id };
}

export async function getOrder(req: Request, res: Response) {
  const order = await Order.findOne(ownFilter(req))
    .populate('customer', 'name email phone')
    .populate('mesa_id', 'numero');
  if (!order) throw new HttpError(404, 'Pedido no encontrado');
  res.json({ ...order.toJSON(), number: await orderNumber(order._id) });
}

// Quién puede pedir cada cambio de estado
function assertAllowed(role: Role, current: OrderStatus, next: OrderStatus) {
  const denied = () => {
    throw new HttpError(403, 'No tienes permiso para este cambio de estado');
  };
  if (role === 'cliente' && !(current === 'pendiente' && next === 'cancelado')) {
    throw new HttpError(403, 'Solo puedes cancelar pedidos pendientes');
  }
  if (role === 'cocina' && !['confirmado', 'en_preparacion', 'listo'].includes(next)) denied();
  if (role === 'mozo' && next !== 'entregado') denied();
}

export async function changeStatus(req: Request, res: Response) {
  const { status } = statusSchema.parse(req.body);
  const filter = ownFilter(req);
  const order = await Order.findOne(filter);
  if (!order) throw new HttpError(404, 'Pedido no encontrado');

  const current = order.status as OrderStatus;
  assertAllowed(req.user!.role, current, status);
  if (!canTransition(current, status)) {
    throw new HttpError(409, `No se puede pasar de "${current}" a "${status}"`);
  }

  // Se filtra por el estado leído para evitar cambios simultáneos contradictorios
  const updated = await Order.findOneAndUpdate({ ...filter, status: current }, { status }, { new: true });
  if (!updated) throw new HttpError(409, 'El pedido cambió; vuelve a cargarlo');

  if (status === 'cancelado') await restoreStock(updated, req.user!.id);

  const number = await orderNumber(updated._id);
  if (status === 'cancelado') {
    void notifyRoles(['cocina'], { title: `Pedido ${code(number)} cancelado`, body: 'Ya no lo prepares', url: '/cocina', tag: 'pedido_cancelado' });
    void notifyAdmins({
      type: 'pedido_cancelado', severity: 'danger', title: `Pedido ${code(number)} cancelado`,
      message: `S/ ${updated.total.toFixed(2)}`, entity: 'Order', entityId: updated.id,
    });
  } else if (status === 'listo') {
    if (updated.type === 'mesa') {
      void notifyRoles(['mozo'], { title: `Pedido ${code(number)} listo`, body: 'Llévalo a la mesa', url: '/mozos', tag: 'pedido_listo' });
    }
    void notifyAdmins({
      type: 'pedido_listo', severity: 'success', title: `Pedido ${code(number)} listo para entregar`,
      message: updated.type === 'mesa' ? 'Pedido de mesa' : updated.type === 'delivery' ? 'Delivery' : 'Recojo',
      entity: 'Order', entityId: updated.id,
    });
  }
  const customerId = updated.customer ? String(updated.customer) : undefined;
  // Tiempo real: el personal y el dueño del pedido ven el cambio al instante
  emit(
    'order:updated',
    { orderId: updated.id, status, number },
    { roles: ['admin', 'mozo', 'cocina'], userIds: customerId ? [customerId] : [] },
  );
  audit(req.user!.id, 'order.status_changed', 'Order', updated.id, { from: current, to: status });
  if (customerId && customerId !== req.user!.id) {
    void notifyUser(customerId, {
      title: 'Restaurante',
      body: STATUS_MESSAGES[status](codeOf(number)),
      url: `/pedidos/${updated.id}`,
    });
  }
  res.json({ ...updated.toJSON(), number });
}

// Comprobante de Yape: solo lo ve el personal o el dueño del pedido
export async function getProof(req: Request, res: Response) {
  const order = await Order.findOne(ownFilter(req)).select('_id');
  if (!order) throw new HttpError(404, 'Pedido no encontrado');
  const proof = await Proof.findOne({ orderId: order._id });
  if (!proof) throw new HttpError(404, 'Este pedido no tiene comprobante');
  res.json({ dataUrl: proof.dataUrl });
}

export { calculateTotal };
