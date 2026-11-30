'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { getMessage } from '@/services/api';
import PushButton from './PushButton';
import { subscribeEvents } from '@/services/events';
import { beep } from '@/services/sound';
import { PAYMENT_LABELS, STATUS_LABELS, money, orderCode, type Order, type OrderStatus } from '@/services/types';

// Respaldo por si la conexión en tiempo real se cae
const REFRESH_MS = 30000;

// Paso del seguimiento que corresponde a cada estado real del sistema
const CURRENT_STEP: Record<OrderStatus, number> = {
  pendiente: 0,
  confirmado: 0,
  en_preparacion: 1,
  listo: 2,
  entregado: 3,
  cancelado: -1,
};

function steps(order: Order) {
  const { status } = order;
  return [
    {
      title: 'Pedido registrado',
      text: status === 'confirmado' ? 'El restaurante confirmó tu pedido.' : 'Hemos recibido tu pedido.',
    },
    {
      title: 'En preparación',
      text:
        status === 'en_preparacion'
          ? 'El restaurante está preparando tus platos.'
          : CURRENT_STEP[status] > 1
            ? 'Tus platos ya fueron preparados.'
            : 'Aquí verás cuando empiecen a preparar tus platos.',
    },
    {
      title: 'Listo para entregar',
      text:
        status === 'entregado'
          ? 'Tu pedido fue entregado.'
          : status === 'listo'
            ? order.type === 'delivery'
              ? 'Tu pedido está listo para el envío.'
              : 'Ya puedes recoger tu pedido en el local.'
            : 'Tu pedido estará listo próximamente.',
    },
  ];
}

export default function OrderDetail({ id }: { id: string }) {
  const { authRequest, token } = useAuth();
  const [order, setOrder] = useState<Order>();
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');

  const load = useCallback(async () => {
    try {
      setOrder(await authRequest<Order>(`/orders/${encodeURIComponent(id)}`));
      setError('');
    } catch (e) {
      setError(getMessage(e));
    }
  }, [id, authRequest]);

  useEffect(() => {
    load();
  }, [load]);

  // Tiempo real (SSE): el estado cambia solo cuando el restaurante actualiza el pedido
  useEffect(() => {
    if (!token) return;
    return subscribeEvents(token, (event, data) => {
      if (event === 'order:updated' && (data as { orderId?: string }).orderId === id) {
        beep();
        load();
      }
    });
  }, [token, id, load]);

  // Respaldo: consulta cada 30 segundos mientras el pedido siga en curso
  const finished = order?.status === 'entregado' || order?.status === 'cancelado';
  useEffect(() => {
    if (finished) return;
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') load();
    }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [finished, load]);

  async function cancel() {
    if (!confirm('¿Cancelar este pedido?')) return;
    setActionError('');
    try {
      await authRequest(`/orders/${encodeURIComponent(id)}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'cancelado' }),
      });
    } catch (e) {
      setActionError(getMessage(e));
    }
    await load();
  }

  if (!order) return error ? <p className="error">{error}</p> : <p>Cargando…</p>;

  const current = CURRENT_STEP[order.status];
  const date = new Date(order.createdAt).toLocaleDateString('es-PE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'America/Lima',
  });

  return (
    <div className="order">
      <div className="order-head">
        <div>
          <h1>Detalle del pedido</h1>
          <p className="muted">Pedido {orderCode(order)} · {date}</p>
        </div>
        <span className={`status ${order.status}`}>{STATUS_LABELS[order.status]}</span>
      </div>

      <section className="panel" aria-live="polite">
        <h2>Estado de tu pedido</h2>
        {order.status === 'cancelado' ? (
          <p>Este pedido fue cancelado.</p>
        ) : (
          <ol className="timeline">
            {steps(order).map((step, index) => {
              const state = index < current ? 'done' : index === current ? 'current' : '';
              return (
                <li key={step.title} className={state} aria-current={state === 'current' ? 'step' : undefined}>
                  <span className="dot">{state === 'done' ? '✓' : index + 1}</span>
                  <div>
                    <strong>{step.title}</strong>
                    <p>{step.text}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      <section className="panel">
        <h2>Resumen de compra</h2>
        {order.items.map((item) => (
          <div className="line" key={item.product}>
            <span>{item.name} × {item.quantity}</span>
            <span>{money(item.price * item.quantity)}</span>
          </div>
        ))}
        <div className="total"><span>Total</span><strong>{money(order.total)}</strong></div>
        <p className="muted">
          {order.type === 'delivery' ? `Delivery a ${order.address}` : 'Recojo en el local'}
          {order.reference && ` · Referencia: ${order.reference}`}
        </p>
        {order.type === 'delivery' && order.deliveryFee ? (
          <p className="muted">Incluye delivery: {money(order.deliveryFee)}</p>
        ) : null}
        {order.paymentMethod && (
          <p className="muted">
            Pago: {PAYMENT_LABELS[order.paymentMethod]}
            {order.paymentMethod !== 'efectivo' &&
              (order.estado_pago === 'verificado' ? ' · verificado ✓' : ' · pendiente de verificación')}
          </p>
        )}
        {order.notes && <p className="muted">Notas: {order.notes}</p>}
      </section>

      {!finished && (
        <p className="muted">
          El estado se actualizará cuando el restaurante procese tu pedido. Se actualiza automáticamente.
        </p>
      )}
      {!finished && <PushButton />}
      {error && <p className="error" role="alert">No se pudo actualizar: {error}</p>}
      {actionError && <p className="error" role="alert">{actionError}</p>}
      <div className="row">
        <button type="button" onClick={load}>Actualizar estado</button>
        {order.status === 'pendiente' && (
          <button type="button" className="outline" onClick={cancel}>Cancelar pedido</button>
        )}
        <Link href="/pedidos">Volver al historial</Link>
      </div>
    </div>
  );
}
