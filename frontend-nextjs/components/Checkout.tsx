'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { getMessage, request } from '@/services/api';
import { PAYMENT_LABELS, money, type Order, type Page, type PaymentMethod, type Product } from '@/services/types';
import DishImage from './DishImage';

export default function Checkout() {
  const { user, authRequest } = useAuth();
  const { items, total, dispatch } = useCart();
  const router = useRouter();
  const [catalog, setCatalog] = useState<Product[]>([]);
  const [type, setType] = useState<Order['type']>('recojo');
  const [payment, setPayment] = useState<PaymentMethod>('efectivo');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Platos disponibles: se usan para las fotos y las sugerencias
  useEffect(() => {
    request<Page<Product>>('/products?limit=50')
      .then((result) => setCatalog(result.data))
      .catch(() => undefined);
  }, []);

  // Primero los platos con etiqueta que aún no están en el carrito
  const suggestions = catalog
    .filter((product) => !items.some((item) => item.id === product._id))
    .sort((a, b) => Number(Boolean(b.tag)) - Number(Boolean(a.tag)))
    .slice(0, 3);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const read = (name: string) => String(data.get(name) ?? '').trim();
    setError('');
    setLoading(true);
    try {
      const order = await authRequest<Order>('/orders', {
        method: 'POST',
        body: JSON.stringify({
          items: items.map((i) => ({ productId: i.id, quantity: i.quantity })),
          type,
          address: type === 'delivery' ? read('address') : '',
          reference: type === 'delivery' ? read('reference') : '',
          notes: read('notes'),
          paymentMethod: payment,
        }),
      });
      dispatch({ type: 'clear' });
      router.push(`/pedidos/${order._id}`);
    } catch (e) {
      setError(getMessage(e));
      setLoading(false);
    }
  }

  if (!items.length) {
    return (
      <div className="panel empty">
        <p>Tu carrito está vacío.</p>
        <Link href="/" className="button">Ver el menú</Link>
      </div>
    );
  }

  return (
    <div className="checkout">
      <div>
        <section className="panel">
          {items.map((item) => {
            const image = catalog.find((p) => p._id === item.id)?.imageUrl ?? item.imageUrl ?? '';
            return (
              <div className="cart-item" key={item.id}>
                <div className="thumb"><DishImage src={image} alt={item.name} /></div>
                <div className="cart-info">
                  <h3>{item.name}</h3>
                  <span className="price">{money(item.price)}</span>
                  <button type="button" className="text-button" onClick={() => dispatch({ type: 'remove', id: item.id })}>
                    Quitar
                  </button>
                </div>
                <div className="stepper">
                  <button
                    type="button"
                    aria-label={`Quitar una unidad de ${item.name}`}
                    disabled={item.quantity <= 1}
                    onClick={() => dispatch({ type: 'quantity', id: item.id, quantity: item.quantity - 1 })}
                  >
                    −
                  </button>
                  <output aria-label={`Cantidad de ${item.name}`}>{item.quantity}</output>
                  <button
                    type="button"
                    aria-label={`Agregar una unidad de ${item.name}`}
                    disabled={item.quantity >= 50}
                    onClick={() => dispatch({ type: 'quantity', id: item.id, quantity: item.quantity + 1 })}
                  >
                    +
                  </button>
                </div>
              </div>
            );
          })}
        </section>

        {suggestions.length > 0 && (
          <section className="panel">
            <h2>¿Deseas agregar algo más? 😋</h2>
            <p className="muted">Completa tu pedido con alguno de estos platos.</p>
            {suggestions.map((product) => (
              <div className="cart-item" key={product._id}>
                <div className="thumb"><DishImage src={product.imageUrl} alt={product.name} /></div>
                <div className="cart-info">
                  <h3>{product.name}</h3>
                  <span className="price">{money(product.price)}</span>
                  <span className="muted description">{product.description}</span>
                </div>
                <button type="button" className="outline" onClick={() => dispatch({ type: 'add', product })}>
                  + Agregar
                </button>
              </div>
            ))}
          </section>
        )}
      </div>

      <aside>
        <section className="panel summary" aria-live="polite">
          <div className="total"><span>Total estimado</span><strong>{money(total)}</strong></div>
          <p className="muted">
            El total se actualiza al agregar productos. El monto final se calcula con los precios
            vigentes al registrar el pedido.
          </p>
        </section>

        {user ? (
          <form className="panel" onSubmit={submit}>
            <h2>Datos de tu pedido</h2>
            <fieldset>
              <legend>Tipo de entrega</legend>
              {([['recojo', 'Recoger en el local'], ['delivery', 'Delivery a domicilio']] as const).map(([value, label]) => (
                <label className="option" key={value}>
                  <input type="radio" name="type" checked={type === value} onChange={() => setType(value)} />
                  {label}
                </label>
              ))}
            </fieldset>
            {type === 'delivery' && (
              <>
                <label>
                  Dirección de entrega
                  <input name="address" required minLength={5} maxLength={200} autoComplete="street-address" />
                </label>
                <label>
                  Referencia (opcional)
                  <input name="reference" maxLength={200} placeholder="Ej.: frente al parque" />
                </label>
              </>
            )}
            <label>
              Notas adicionales (opcional)
              <textarea name="notes" maxLength={300} rows={3} placeholder="Ej.: sin cebolla china" />
            </label>
            <fieldset>
              <legend>Método de pago</legend>
              {(Object.keys(PAYMENT_LABELS) as PaymentMethod[]).map((value) => (
                <label className="option" key={value}>
                  <input type="radio" name="payment" checked={payment === value} onChange={() => setPayment(value)} />
                  {PAYMENT_LABELS[value]}
                </label>
              ))}
            </fieldset>
            <p className="muted">
              Esta web no realiza cobros: el pago se coordina con el restaurante.
              Revisa tu pedido antes de confirmarlo.
            </p>
            {error && <p className="error" role="alert">{error}</p>}
            <button className="wide" disabled={loading}>{loading ? 'Enviando…' : 'Confirmar pedido'}</button>
          </form>
        ) : (
          <div className="panel empty">
            <p>Inicia sesión para completar tu pedido.</p>
            <Link href="/login" className="button">Iniciar sesión</Link>
          </div>
        )}
      </aside>
    </div>
  );
}
