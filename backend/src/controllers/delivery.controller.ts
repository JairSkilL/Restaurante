import type { Request, Response } from 'express';
import { quote } from '../utils/delivery';
import { quoteSchema } from '../utils/schemas';

export async function quoteDelivery(req: Request, res: Response) {
  res.json(await quote(quoteSchema.parse(req.body)));
}
