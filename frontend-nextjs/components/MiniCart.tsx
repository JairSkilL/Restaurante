'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useCart } from '@/context/CartContext';
import { IMAGE_HOSTS } from '@/services/imageHosts';
import { money } from '@/services/types';

const optimizable = (src?: string) => {
  try { return !!src && IMAGE_HOSTS.includes(new URL(src).hostname); } catch { return false; }
};

// Carrito lateral (escritorio) + barra flotante (celular y tablet): ambos llevan a /carrito
export default function MiniCart() {
  const { items, count, total, dispatch } = useCart();

  return (
    <>
      <aside className="mini-cart" aria-label="Tu carrito">
        <h2>Tu pedido {count > 0 && <span className="count-pill">{count}</span>}</h2>
        {items.length === 0 ? (
          <p className="muted">Aún no agregas platos. Toca el botón <b>+</b> de cualquier plato.</p>
        ) : (
          <ul>
            {items.map((item) => (
              <li key={item.id}>
                {item.imageUrl && (
                  <Image src={item.imageUrl} alt="" width={44} height={44} unoptimized={!optimizable(item.imageUrl)} />
                )}
                <div className="mc-info">
                  <span className="mc-name">{item.name}</span>
                  <span className="muted">{money(item.price * item.quantity)}</span>
                </div>
                <div className="stepper">
                  <button type="button" aria-label={`Quitar uno de ${item.name}`}
                    onClick={() => item.quantity > 1 ? dispatch({ type: 'quantity', id: item.id, quantity: item.quantity - 1 }) : dispatch({ type: 'remove', id: item.id })}>−</button>
                  <span>{item.quantity}</span>
                  <button type="button" aria-label={`Agregar uno de ${item.name}`}
                    onClick={() => dispatch({ type: 'quantity', id: item.id, quantity: item.quantity + 1 })}>+</button>
                </div>
              </li>
            ))}
          </ul>
        )}
        <div className="mc-total"><span>Total estimado</span><strong>{money(total)}</strong></div>
        <Link href="/carrito" className="button block" aria-disabled={count === 0}>Ir al carrito</Link>
      </aside>

      {count > 0 && (
        <Link href="/carrito" className="cart-fab">
          <span>🛒 Ver carrito ({count})</span>
          <strong>{money(total)}</strong>
        </Link>
      )}
    </>
  );
}
