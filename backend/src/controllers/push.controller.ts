import type { Request, Response } from 'express';
import { env } from '../config/env';
import { PushSubscription } from '../models/PushSubscription';
import { notifyUser, pushEnabled } from '../utils/push';
import { pushPreferencesSchema, pushSubscriptionSchema } from '../utils/schemas';

export function publicKey(_req: Request, res: Response) {
  res.json({ enabled: pushEnabled, publicKey: pushEnabled ? env.vapidPublicKey : '' });
}

export async function subscribe(req: Request, res: Response) {
  const { endpoint, keys, sound, vibrate } = pushSubscriptionSchema.parse(req.body);
  await PushSubscription.updateOne(
    { endpoint },
    { $set: { userId: req.user!.id, keys, ...(sound !== undefined && { sound }), ...(vibrate !== undefined && { vibrate }) } },
    { upsert: true },
  );
  res.status(201).json({ subscribed: true });
}

export async function unsubscribe(req: Request, res: Response) {
  const { endpoint } = pushSubscriptionSchema.pick({ endpoint: true }).parse(req.body);
  await PushSubscription.deleteOne({ endpoint, userId: req.user!.id });
  res.status(204).end();
}

export async function preferences(req: Request, res: Response) {
  const { endpoint, sound, vibrate } = pushPreferencesSchema.parse(req.body);
  await PushSubscription.updateOne({ endpoint, userId: req.user!.id }, { $set: { sound, vibrate } });
  res.json({ sound, vibrate });
}

// Aviso de prueba al propio usuario (botón "Probar aviso" de Configuración)
export async function test(req: Request, res: Response) {
  const count = await PushSubscription.countDocuments({ userId: req.user!.id });
  if (!pushEnabled || !count) {
    res.json({ sent: false, reason: pushEnabled ? 'NO_SUBSCRIPTION' : 'PUSH_DISABLED' });
    return;
  }
  await notifyUser(req.user!.id, {
    title: 'Notificación de prueba',
    body: '¡Listo! Así te avisaremos en la barra de notificaciones.',
    url: '/configuracion',
    tag: 'test',
  });
  res.json({ sent: true });
}
