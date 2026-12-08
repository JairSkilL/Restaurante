'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';

const Icon = ({ d }: { d: string }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);

const ICONS = {
  menu: 'M3 11l9-8 9 8M5 10v10h14V10',
  cart: 'M2 3h3l2.5 12h11.5l2-8H6M9 20a1 1 0 1 0 0 .01M18 20a1 1 0 1 0 0 .01',
  orders: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6',
  settings: 'M12 15a3 3 0 1 0 0-6a3 3 0 0 0 0 6M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
  logout: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9',
  user: 'M12 12a4 4 0 1 0 0-8a4 4 0 0 0 0 8M4 21a8 8 0 0 1 16 0',
};

export default function Header() {
  const { user, ready, logout } = useAuth();
  const { count, dispatch } = useCart();
  const router = useRouter();
  const path = usePathname();
  const on = (href: string) => (href === '/' ? path === '/' : path.startsWith(href));

  async function handleLogout() {
    await logout();
    dispatch({ type: 'clear' });
    router.push('/');
  }

  const link = (href: string, icon: keyof typeof ICONS, label: string, extra?: string) => (
    <Link href={href} className={on(href) ? 'active' : undefined} aria-label={label} title={label}>
      <Icon d={ICONS[icon]} />
      <span className="nav-label">{label}{extra}</span>
    </Link>
  );

  return (
    <header>
      <Link href="/" className="brand" aria-label="Inicio">
        <Image src="/logo-panda.svg" alt="" width={40} height={40} priority />
        <span className="brand-name">Restaurante Jair</span>
      </Link>
      <nav>
        {link('/', 'menu', 'Menú')}
        {link('/carrito', 'cart', 'Carrito', ` (${count})`)}
        {ready && user && (
          <>
            {link('/pedidos', 'orders', 'Mis pedidos')}
            {link('/configuracion', 'settings', 'Configuración')}
            <span className="welcome"><Icon d={ICONS.user} /><span className="nav-label">Hola, {user.name.split(' ')[0]}</span></span>
            <button type="button" className="logout" onClick={handleLogout} aria-label="Cerrar sesión" title="Cerrar sesión">
              <Icon d={ICONS.logout} /><span className="nav-label">Cerrar sesión</span>
            </button>
          </>
        )}
        {ready && !user && (
          <>
            <Link href="/login">Ingresar</Link>
            <Link href="/registro" className="pill">Registrarse</Link>
          </>
        )}
      </nav>
    </header>
  );
}
