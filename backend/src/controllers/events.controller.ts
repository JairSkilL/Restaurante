import type { Request, Response } from 'express';
import { addClient } from '../utils/events';

export function stream(req: Request, res: Response) {
  addClient(req, res);
}
