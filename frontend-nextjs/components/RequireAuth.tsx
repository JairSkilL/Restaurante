'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';

// Protege la vista; los datos los protege el backend con el token
export default function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, ready } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (ready && !user) router.replace('/login');
    // Con clave temporal no se puede usar nada más hasta cambiarla
    else if (ready && user?.mustChangePassword) router.replace('/cambiar-clave');
  }, [ready, user, router]);

  if (!ready || !user || user.mustChangePassword) return <p>Verificando sesión…</p>;
  return children;
}
