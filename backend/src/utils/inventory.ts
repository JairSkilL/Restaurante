import { InventoryMovement } from '../models/InventoryMovement';
import { Product } from '../models/Product';
import { HttpError } from './HttpError';
import { emit } from './events';
import { notifyAdmins } from './notifications';

export interface MoveStockInput {
  productId: string;
  type: 'entrada' | 'salida' | 'ajuste';
  quantity: number;
  reason: string;
  userId?: string;
}

// Todos los cambios de stock pasan por aquí y quedan en el kardex.
// - salida: descuenta solo si alcanza (operación atómica, sin ventas dobles)
// - ajuste: la cantidad es el nuevo stock total
export async function moveStock({ productId, type, quantity, reason, userId }: MoveStockInput) {
  const filter: Record<string, unknown> = { _id: productId };
  if (type === 'salida') filter.stock = { $gte: quantity };
  const update =
    type === 'ajuste' ? { $set: { stock: quantity } } : { $inc: { stock: type === 'entrada' ? quantity : -quantity } };

  // new: false devuelve el documento anterior, de donde sale el stock previo
  const before = await Product.findOneAndUpdate(filter, update, { new: false });
  if (!before) {
    const product = await Product.findById(productId).select('name stock');
    if (!product) throw new HttpError(404, 'Plato no encontrado');
    throw new HttpError(
      409,
      `Stock insuficiente de "${product.name}" (quedan ${product.stock})`,
      'INSUFFICIENT_STOCK',
    );
  }

  const previousStock = before.stock;
  const newStock = type === 'ajuste' ? quantity : type === 'entrada' ? previousStock + quantity : previousStock - quantity;

  // Sin stock no hay venta: el plato se oculta del menú hasta que se reponga
  if (before.isStockTracked) {
    if (newStock <= 0) await Product.updateOne({ _id: productId }, { available: false });
    else if (previousStock <= 0) await Product.updateOne({ _id: productId }, { available: true });
    if (newStock <= before.stockMinimo) {
      emit('stock:low', { productId, name: before.name, stock: newStock }, { roles: ['admin'] });
      // Solo al cruzar el mínimo (o agotarse): no se repite el aviso en cada venta posterior
      if (previousStock > before.stockMinimo || (newStock <= 0 && previousStock > 0)) {
        void notifyAdmins({
          type: 'stock_bajo',
          severity: newStock <= 0 ? 'danger' : 'warning',
          title: newStock <= 0 ? `${before.name} agotado` : `Inventario bajo: ${before.name}`,
          message: `Quedan ${newStock} ${before.unit ?? ''}`.trim(),
          entity: 'Product',
          entityId: productId,
        });
      }
    }
  }

  const movement = await InventoryMovement.create({
    productId,
    type,
    quantity,
    reason,
    userId,
    previousStock,
    newStock,
  });
  return movement;
}
