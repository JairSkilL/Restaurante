import { Notification, NOTIFICATION_TYPES, SEVERITIES } from '../models/Notification';
import { emit } from './events';
import { notifyRoles } from './push';

interface NotifyInput {
  type: (typeof NOTIFICATION_TYPES)[number];
  severity?: (typeof SEVERITIES)[number];
  title: string;
  message?: string;
  entity?: string;
  entityId?: string;
}

// Guarda el aviso y lo empuja a los administradores conectados. Nunca interrumpe la operación que lo origina.
export async function notifyAdmins(input: NotifyInput) {
  try {
    const doc = await Notification.create({ severity: 'info', ...input });
    emit('notification:new', { id: doc.id, type: doc.type }, { roles: ['admin'] });
    const url = input.type === 'stock_bajo' ? '/inventario' : input.entity === 'Mesa' ? '/mozos' : '/pedidos';
    void notifyRoles(['admin'], { title: input.title, body: input.message ?? '', url, tag: input.type });
  } catch (error) {
    console.error('No se pudo crear la notificación:', (error as Error).message);
  }
}

export const code = (n: number) => `#${String(n).padStart(3, '0')}`;
