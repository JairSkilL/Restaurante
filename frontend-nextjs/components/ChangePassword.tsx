'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '@/context/AuthContext';
import { getMessage } from '@/services/api';

export default function ChangePassword() {
  const { user, ready, changeTempPassword, logout } = useAuth();
  const router = useRouter();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!ready) return;
    if (!user) router.replace('/login');
    else if (!user.mustChangePassword) router.replace('/');
  }, [ready, user, router]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const password = String(data.get('password'));
    if (password !== String(data.get('confirm'))) return setError('Las contraseñas no coinciden');
    setError('');
    setLoading(true);
    try {
      await changeTempPassword(password);
      router.push('/');
    } catch (e) {
      setError(getMessage(e));
      setLoading(false);
    }
  }

  if (!ready || !user?.mustChangePassword) return <p>Verificando sesión…</p>;

  return (
    <form className="panel auth" onSubmit={submit}>
      <h1>Cambiar contraseña</h1>
      <p className="muted">
        Ingresaste con una clave temporal. Por seguridad debes crear una nueva contraseña para continuar.
      </p>
      <label>
        Nueva contraseña
        <input name="password" type="password" required minLength={8} maxLength={72} autoComplete="new-password" />
      </label>
      <label>
        Repite la contraseña
        <input name="confirm" type="password" required minLength={8} maxLength={72} autoComplete="new-password" />
      </label>
      {error && <p className="error" role="alert">{error}</p>}
      <button disabled={loading}>Guardar contraseña</button>
      <p>
        <button type="button" className="text-button" onClick={() => logout().then(() => router.push('/login'))}>
          Cancelar y salir
        </button>
      </p>
    </form>
  );
}
