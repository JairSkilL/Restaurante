import webpush from 'web-push';
import { env } from '../config/env';
import { PushSubscription } from '../models/PushSubscription';
import { User, type Role } from '../models/User';

export const pushEnabled = Boolean(env.vapidPublicKey && env.vapidPrivateKey);

if (pushEnabled) {
  webpush.setVapidDetails(env.vapidSubject, env.vapidPublicKey, env.vapidPrivateKey);
}

export interface PushPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
}

// Envía a las suscripciones indicadas; cada dispositivo recibe sus propias preferencias de sonido y vibración
async function deliver(filter: Record<string, unknown>, payload: PushPayload) {
  const subscriptions = await PushSubscription.find(filter);
  await Promise.all(
    subscriptions.map(async (sub) => {
      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.keys!.p256dh, auth: sub.keys!.auth } },
          JSON.stringify({
            ...payload,
            // silent:true apaga sonido y vibración en ese dispositivo
            silent: sub.sound === false && sub.vibrate === false,
            vibrate: sub.vibrate !== false ? [220, 100, 220] : undefined,
          }),
          { urgency: 'high', TTL: 60 * 60 },
        );
      } catch (error) {
        const status = (error as { statusCode?: number }).statusCode;
        // 404 y 410: la suscripción ya no existe en el navegador
        if (status === 404 || status === 410) await PushSubscription.deleteOne({ _id: sub._id });
        else console.error('Error de notificación push:', status ?? error);
      }
    }),
  );
}

// Nunca lanza errores: una notificación fallida no debe romper la operación que la origina
export async function notifyUser(userId: string, payload: PushPayload) {
  if (!pushEnabled) return;
  try {
    await deliver({ userId }, payload);
  } catch (error) {
    console.error('Error de notificación push:', error);
  }
}

// Avisa a todo el personal activo de esos roles (ej.: cocina cuando entra un pedido)
export async function notifyRoles(roles: Role[], payload: PushPayload, excludeUserId?: string) {
  if (!pushEnabled) return;
  try {
    const users = await User.find({ role: { $in: roles }, active: true }).select('_id');
    const ids = users.map((u) => u.id).filter((id) => id !== excludeUserId);
    if (ids.length) await deliver({ userId: { $in: ids } }, payload);
  } catch (error) {
    console.error('Error de notificación push:', error);
  }
}
