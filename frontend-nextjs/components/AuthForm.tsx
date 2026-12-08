'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { getMessage } from '@/services/api';
import PasswordField from './PasswordField';

// Número de WhatsApp del restaurante, con código de país y sin "+" (ej.: 51987654321)
const WHATSAPP = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? '51TUNUMERO';
const helpLink = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(
  'Hola, necesito recuperar mi contraseña. Mi celular o correo registrado es: ',
)}`;

export default function AuthForm({ mode }: { mode: 'login' | 'register' }) {
  const isRegister = mode === 'register';
  const { login, register } = useAuth();
  const { count } = useCart();
  const router = useRouter();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const email = String(data.get('email') ?? '').trim();
    setError('');
    setLoading(true);
    try {
      const user = isRegister
        ? await register(String(data.get('name')).trim(), email, phone.trim(), password)
        : await login(email, phone.trim(), password);
      if (user.mustChangePassword) router.push('/cambiar-clave');
      else router.push(count ? '/carrito' : '/');
    } catch (e) {
      setError(getMessage(e));
      setLoading(false);
    }
  }

  // En el login basta con el correo o el celular
  const loginByPhone = !isRegister && phone.trim().length > 0;

  return (
    <form className="panel auth" onSubmit={submit}>
      <h1>{isRegister ? 'Crear cuenta' : 'Iniciar sesión'}</h1>
      <p className="auth-sub">{isRegister ? 'Regístrate para hacer pedidos y seguirlos en tiempo real.' : 'Ingresa para ver tus pedidos y pedir más rápido.'}</p>
      {isRegister && (
        <label>
          Nombre
          <input name="name" required minLength={2} maxLength={80} autoComplete="name" />
        </label>
      )}
      <label>
        Correo
        <input name="email" type="email" required={!loginByPhone} autoComplete="email" />
      </label>
      <label>
        Celular {isRegister ? '(opcional)' : '(opcional, para ingresar con tu número)'}
        <input
          name="phone"
          type="tel"
          inputMode="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="987654321"
          maxLength={15}
          autoComplete="tel"
        />
      </label>
      <PasswordField
        value={password}
        onChange={setPassword}
        showStrength={isRegister}
        minLength={isRegister ? 8 : 1}
        autoComplete={isRegister ? 'new-password' : 'current-password'}
      />
      {error && <p className="error" role="alert">{error}</p>}
      <button className="wide" disabled={loading}>{loading ? 'Un momento…' : isRegister ? 'Registrarme' : 'Ingresar'}</button>
      {!isRegister && (
        <a className="forgot" href={helpLink} target="_blank" rel="noopener noreferrer">
          ¿Olvidaste tu contraseña? Pedir ayuda
        </a>
      )}
      <div className="auth-divider"><span>{isRegister ? '¿Ya tienes cuenta?' : '¿Aún no tienes cuenta?'}</span></div>
      <Link href={isRegister ? '/login' : '/registro'} className="button outline block">
        {isRegister ? 'Iniciar sesión' : 'Crear una cuenta'}
      </Link>
    </form>
  );
}
