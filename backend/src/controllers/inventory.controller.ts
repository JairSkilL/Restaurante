import type { Request, Response } from 'express';
import { InventoryMovement } from '../models/InventoryMovement';
import { Product } from '../models/Product';
import { audit } from '../utils/audit';
import { moveStock } from '../utils/inventory';
import { inventoryAdjustSchema, inventoryQuerySchema } from '../utils/schemas';

const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export async function listStock(req: Request, res: Response) {
  const { search, lowStock, tracked, page, limit } = inventoryQuerySchema.parse(req.query);
  const filter: Record<string, unknown> = {};
  if (search) filter.name = { $regex: escapeRegex(search), $options: 'i' };
  if (tracked === 'true') filter.isStockTracked = true;
  if (lowStock === 'true') {
    filter.isStockTracked = true;
    filter.$expr = { $lte: ['$stock', '$stockMinimo'] };
  }
  const [data, total] = await Promise.all([
    Product.find(filter).sort({ name: 1, _id: 1 }).skip((page - 1) * limit).limit(limit),
    Product.countDocuments(filter),
  ]);
  res.json({ data, total, page, pages: Math.ceil(total / limit) });
}

export async function adjust(req: Request, res: Response) {
  const input = inventoryAdjustSchema.parse(req.body);
  const movement = await moveStock({ ...input, userId: req.user!.id });
  audit(req.user!.id, 'inventory.adjusted', 'Product', input.productId, input);
  res.status(201).json(movement);
}

// Kardex: historial de movimientos, del más reciente al más antiguo
export async function movements(req: Request, res: Response) {
  const { productId, page, limit } = inventoryQuerySchema.parse(req.query);
  const filter = productId ? { productId } : {};
  const [data, total] = await Promise.all([
    InventoryMovement.find(filter)
      .populate('productId', 'name unit')
      .populate('userId', 'name')
      .sort({ date: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    InventoryMovement.countDocuments(filter),
  ]);
  res.json({ data, total, page, pages: Math.ceil(total / limit) });
}
