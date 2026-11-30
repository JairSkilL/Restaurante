import type { Request, Response } from 'express';
import type { Role } from '../models/User';

// Tiempo real con Server-Sent Events: sin dependencias y compatible con Render y Vercel
interface Client {
  res: Response;
  userId: string;
  role: Role;
}

const clients = new Set<Client>();

export function addClient(req: Request, res: Response) {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.write('retry: 5000\n\n');

  const client: Client = { res, userId: req.user!.id, role: req.user!.role };
  clients.add(client);
  // El comentario periódico evita que el proxy cierre la conexión por inactividad
  const heartbeat = setInterval(() => res.write(': ping\n\n'), 25000);
  req.on('close', () => {
    clearInterval(heartbeat);
    clients.delete(client);
  });
  res.write(`event: ready\ndata: {}\n\n`);
}

export interface Target {
  roles?: Role[];
  userIds?: string[];
}

// Envía el evento solo a quienes corresponde; sin destino, a todos los conectados
export function emit(event: string, data: unknown, target?: Target) {
  const message = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const client of clients) {
    const allowed =
      !target ||
      target.roles?.includes(client.role) ||
      target.userIds?.includes(client.userId);
    if (allowed) client.res.write(message);
  }
}

export const connectedClients = () => clients.size;
