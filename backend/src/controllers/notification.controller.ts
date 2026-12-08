import type { Request, Response } from 'express';
import { Notification } from '../models/Notification';
import { HttpError } from '../utils/HttpError';
import { objectId } from '../utils/schemas';

const view = (n: any, userId: string) => ({
  _id: n.id,
  type: n.type,
  severity: n.severity,
  title: n.title,
  message: n.message,
  entity: n.entity,
  entityId: n.entityId,
  createdAt: n.createdAt,
  read: (n.readBy ?? []).some((id: unknown) => String(id) === userId),
});

export async function list(req: Request, res: Response) {
  const userId = req.user!.id;
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 10));
  const page = Math.max(1, Number(req.query.page) || 1);
  const onlyUnread = req.query.unread === 'true';
  const filter = onlyUnread ? { readBy: { $ne: userId } } : {};

  const [items, total, unread] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    Notification.countDocuments(filter),
    Notification.countDocuments({ readBy: { $ne: userId } }),
  ]);
  res.json({ data: items.map((n) => view(n, userId)), total, page, pages: Math.ceil(total / limit), unread });
}

export async function markRead(req: Request, res: Response) {
  const result = await Notification.updateOne(
    { _id: objectId.parse(req.params.id) },
    { $addToSet: { readBy: req.user!.id } },
  );
  if (!result.matchedCount) throw new HttpError(404, 'Notificación no encontrada');
  res.json({ read: true });
}

// Solo marca como leídas: el historial de avisos no se borra
export async function markAllRead(req: Request, res: Response) {
  const result = await Notification.updateMany({ readBy: { $ne: req.user!.id } }, { $addToSet: { readBy: req.user!.id } });
  res.json({ updated: result.modifiedCount });
}
