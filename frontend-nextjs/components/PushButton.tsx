'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { getMessage } from '@/services/api';
import { enablePush, pushSupported } from '@/services/push';

// Botón explícito: el navegador solo permite pedir permiso tras un gesto del usuario
export default function PushButton() {
  const { token } = useAuth();
  const [state, setState] = useState<'idle' | 'busy' | 'on' | 'denied' | 'unavailable' | 'hidden'>('hidden');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!pushSupported()) return setState('hidden');
    setState(Notification.permission === 'granted' ? 'on' : Notification.permission === 'denied' ? 'denied' : 'idle');
  }, []);

  if (!token || state === 'hidden') return null;

  async function enable() {
    setState('busy');
    setError('');
    try {
      const result = await enablePush(token!);
      setState(result === 'ok' ? 'on' : result);
    } catch (e) {
      setError(getMessage(e));
      setState('idle');
    }
  }

  return (
    <div className="push-box">
      {state === 'on' && <p className="ok">🔔 Notificaciones activadas en este dispositivo.</p>}
      {state === 'denied' && <p className="muted">Bloqueaste las notificaciones; actívalas desde los ajustes del navegador.</p>}
      {state === 'unavailable' && <p className="muted">Las notificaciones no están disponibles por ahora.</p>}
      {(state === 'idle' || state === 'busy') && (
        <button type="button" className="outline" disabled={state === 'busy'} onClick={enable}>
          🔔 Activar notificaciones de mis pedidos
        </button>
      )}
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}