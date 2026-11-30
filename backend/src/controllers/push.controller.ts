import type { Request, Response } from 'express';
import { env } from '../config/env';
import { PushSubscription } from '../models/PushSubscription';
import { pushEnabled } from '../utils/push';
import { pushSubscriptionSchema } from '../utils/schemas';

export function publicKey(_req: Request, res: Response) {
  res.json({ enabled: pushEnabled, publicKey: pushEnabled ? env.vapidPublicKey : '' });
}

export async function subscribe(req: Request, res: Response) {
  const { endpoint, keys } = pushSubscriptionSchema.parse(req.body);
  await PushSubscription.updateOne({ endpoint }, { $set: { userId: req.user!.id, keys } }, { upsert: true });
  res.status(201).json({ subscribed: true });
}

export async function unsubscribe(req: Request, res: Response) {
  const { endpoint } = pushSubscriptionSchema.pick({ endpoint: true }).parse(req.body);
  await PushSubscription.deleteOne({ endpoint, userId: req.user!.id });
  res.status(204).end();
}
