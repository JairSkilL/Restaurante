import webpush from 'web-push';
import { env } from '../config/env';
import { PushSubscription } from '../models/PushSubscription';

export const pushEnabled = Boolean(env.vapidPublicKey && env.vapidPrivateKey);

if (pushEnabled) {
  webpush.setVapidDetails(env.vapidSubject, env.vapidPublicKey, env.vapidPrivateKey);
}

export interface PushPayload {
  title: string;
  body: string;
  url?: string;
}

// Nunca lanza errores: una notificación fallida no debe romper el cambio de estado
export async function notifyUser(userId: string, payload: PushPayload) {
  if (!pushEnabled) return;
  try {
    const subscriptions = await PushSubscription.find({ userId });
    await Promise.all(
      subscriptions.map(async (sub) => {
        try {
          await webpush.sendNotification(
            { endpoint: sub.endpoint, keys: { p256dh: sub.keys!.p256dh, auth: sub.keys!.auth } },
            JSON.stringify(payload),
          );
        } catch (error) {
          const status = (error as { statusCode?: number }).statusCode;
          // 404 y 410: la suscripción ya no existe en el navegador
          if (status === 404 || status === 410) await PushSubscription.deleteOne({ _id: sub._id });
          else console.error('Error de notificación push:', status ?? error);
        }
      }),
    );
  } catch (error) {
    console.error('Error de notificación push:', error);
  }
}
