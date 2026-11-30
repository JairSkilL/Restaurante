'use client';

import { useEffect } from 'react';

// Registra el service worker (necesario para instalar la app y recibir notificaciones)
export default function PwaSetup() {
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/service-worker.js').catch(() => undefined);
    }
  }, []);
  return null;
}
