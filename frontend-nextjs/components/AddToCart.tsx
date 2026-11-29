'use client';

import Link from 'next/link';
import { useCart } from '@/context/CartContext';
import type { Product } from '@/services/types';

export default function AddToCart({ product }: { product: Product }) {
  const { items, count, dispatch } = useCart();
  const quantity = items.find((i) => i.id === product._id)?.quantity ?? 0;

  return (
    <div className="cart-actions">
      <button type="button" onClick={() => dispatch({ type: 'add', product })}>
        {quantity ? `Agregar otro (${quantity})` : '+ Agregar al carrito'}
      </button>
      <Link href="/carrito" className="cart-link" aria-label={`Ir al carrito (${count})`} title="Ir al carrito">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="9" cy="20" r="1.5" />
          <circle cx="18" cy="20" r="1.5" />
          <path d="M2 3h3l2.5 12h11.5l2-8H6" />
        </svg>
        {count > 0 && <span>{count}</span>}
      </Link>
    </div>
  );
}
