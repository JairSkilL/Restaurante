import type { Metadata, Viewport } from 'next';
import Header from '@/components/Header';
import PwaSetup from '@/components/PwaSetup';
import { AuthProvider } from '@/context/AuthContext';
import { CartProvider } from '@/context/CartContext';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'Restaurante | Pedidos en línea', template: '%s | Restaurante' },
  description: 'Consulta el menú y haz tu pedido en línea.',
  manifest: '/manifest.json',
  icons: { icon: '/icon-192.png', apple: '/icon-192.png' },
  appleWebApp: { capable: true, title: 'Restaurante', statusBarStyle: 'default' },
};

export const viewport: Viewport = { themeColor: '#9a4730' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>
        <PwaSetup />
        <AuthProvider>
          <CartProvider>
            <Header />
            <main>{children}</main>
          </CartProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
