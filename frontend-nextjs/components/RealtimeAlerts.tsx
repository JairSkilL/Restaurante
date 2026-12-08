'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { subscribeEvents } from '@/services/events';
import { alertUser } from '@/services/sound';
import { STATUS_LABELS, type OrderStatus } from '@/services/types';

interface Toast { id: number; text: string; orderId?: string }

// Aviso global para el cliente: suena, vibra y muestra un mensaje en cualquier página
export default function RealtimeAlerts() {
  const { token, user } = useAuth();
  const [toasts, setToasts] = useState<Toast[]>([]);

  useEffect(() => {
    if (!token || user?.role !== 'cliente') return;
    return subscribeEvents(token, (event, data) => {
      if (event !== 'order:updated') return;
      const { orderId, status } = data as { orderId?: string; status?: OrderStatus };
      const label = status ? STATUS_LABELS[status] : 'actualizado';
      const toast = { id: Date.now(), text: `Tu pedido ahora está: ${label}`, orderId };
      alertUser();
      setToasts((list) => [...list.slice(-2), toast]);
      setTimeout(() => setToasts((list) => list.filter((t) => t.id !== toast.id)), 7000);
    });
  }, [token, user?.role]);

  if (!toasts.length) return null;
  return (
    <div className="toast-stack" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className="toast">
          🔔 {t.text}{t.orderId && <> · <Link href={`/pedidos/${t.orderId}`}>Ver</Link></>}
        </div>
      ))}
    </div>
  );
}
