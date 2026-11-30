'use client';

import dynamic from 'next/dynamic';
import { useCallback, useMemo, useRef, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { getMessage } from '@/services/api';
import { money, type DeliveryQuote } from '@/services/types';

// Leaflet usa window: solo se carga en el navegador
const DeliveryMap = dynamic(() => import('./DeliveryMap'), {
  ssr: false,
  loading: () => <div className="delivery-map placeholder">Cargando mapa…</div>,
});

interface Props {
  address: string;
  onAddress: (value: string) => void;
  quote: DeliveryQuote | null;
  onQuote: (quote: DeliveryQuote | null) => void;
}

const LAT = Number(process.env.NEXT_PUBLIC_RESTAURANT_LAT);
const LNG = Number(process.env.NEXT_PUBLIC_RESTAURANT_LNG);

export default function DeliveryPicker({ address, onAddress, quote, onQuote }: Props) {
  const { authRequest } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const last = useRef(0);
  // Centro inicial: el local (o Lima si no se configuró)
  const center = useMemo<[number, number]>(
    () => (Number.isFinite(LAT) && Number.isFinite(LNG) && LAT && LNG ? [LAT, LNG] : [-12.0464, -77.0428]),
    [],
  );

  const run = useCallback(
    async (body: object) => {
      const ticket = ++last.current;
      setBusy(true);
      setError('');
      try {
        const result = await authRequest<DeliveryQuote>('/delivery/quote', {
          method: 'POST',
          body: JSON.stringify(body),
        });
        if (ticket !== last.current) return; // llegó una consulta más nueva
        onQuote(result);
      } catch (e) {
        if (ticket !== last.current) return;
        onQuote(null);
        setError(getMessage(e));
      } finally {
        if (ticket === last.current) setBusy(false);
      }
    },
    [authRequest, onQuote],
  );

  return (
    <div className="delivery">
      <div className="row">
        <input
          value={address}
          onChange={(e) => {
            onAddress(e.target.value);
            onQuote(null);
          }}
          placeholder="Dirección de entrega (Avenida, número, distrito)"
          minLength={5}
          maxLength={200}
          autoComplete="street-address"
          aria-label="Dirección de entrega"
        />
        <button type="button" disabled={busy || address.trim().length < 5} onClick={() => run({ address: address.trim() })}>
          {busy ? 'Buscando…' : 'Ubicar en el mapa'}
        </button>
      </div>
      <DeliveryMap
        lat={quote?.lat}
        lng={quote?.lng}
        center={center}
        onMove={(lat, lng) => run({ lat, lng })}
      />
      <p className="muted">Arrastra el pin o toca el mapa para ajustar el punto exacto de entrega.</p>
      {quote && (
        <p className="delivery-fee" aria-live="polite">
          Distancia por carretera: {(quote.distanceMeters / 1000).toFixed(2)} km · Costo de delivery:{' '}
          <strong>{money(quote.fee)}</strong>
        </p>
      )}
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}
