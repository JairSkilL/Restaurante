'use client';

import Link from 'next/link';
import { useCart } from '@/context/CartContext';
import { TAG_LABELS, money, type Product } from '@/services/types';
import DishImage from './DishImage';

// Tarjeta horizontal: foto a la izquierda; nombre, descripción, precio y botón "+" a la derecha
export default function MenuCard({ product }: { product: Product }) {
  const { items, dispatch } = useCart();
  const quantity = items.find((i) => i.id === product._id)?.quantity ?? 0;

  return (
    <article className="mcard">
      <div className="mcard-media">
        <DishImage src={product.imageUrl} alt={product.name} />
        {product.tag && <span className="mtag">{TAG_LABELS[product.tag]}</span>}
      </div>
      <div className="mcard-body">
        <h3><Link href={`/platos/${product._id}`}>{product.name}</Link></h3>
        <p className="mdesc">{product.description}</p>
        <div className="mcard-foot">
          <strong className="mprice">{money(product.price)}</strong>
          <button
            type="button"
            className="add-btn"
            aria-label={`Agregar ${product.name} al carrito${quantity ? ` (${quantity} en el carrito)` : ''}`}
            onClick={() => dispatch({ type: 'add', product })}
          >
            +
            {quantity > 0 && <span className="add-qty">{quantity}</span>}
          </button>
        </div>
      </div>
    </article>
  );
}
