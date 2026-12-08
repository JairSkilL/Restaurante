import type { Metadata, Viewport } from 'next';
import { DM_Sans, Sora } from 'next/font/google';
import Footer from '@/components/Footer';
import Header from '@/components/Header';
import RealtimeAlerts from '@/components/RealtimeAlerts';
import PwaSetup from '@/components/PwaSetup';
import { AuthProvider } from '@/context/AuthContext';
import { CartProvider } from '@/context/CartContext';
import './globals.css';

const sora = Sora({ subsets: ['latin'], weight: ['600', '700', '800'], variable: '--font-head', display: 'swap' });
const dmSans = DM_Sans({ subsets: ['latin'], variable: '--font-body', display: 'swap' });

export const metadata: Metadata = {
  title: { default: 'Restaurante Jair | Pedidos en línea', template: '%s | Restaurante Jair' },
  description: 'Consulta el menú y haz tu pedido en línea.',
  manifest: '/manifest.json',
  icons: { icon: '/icon-192.png', apple: '/apple-touch-icon.png' },
  appleWebApp: { capable: true, title: 'Restaurante Jair', statusBarStyle: 'black-translucent' },
};

export const viewport: Viewport = { themeColor: '#111111' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={`${sora.variable} ${dmSans.variable}`}>
      <body>
        <PwaSetup />
        <AuthProvider>
          <CartProvider>
            <Header />
            <RealtimeAlerts />
            <main>{children}</main>
            <Footer />
          </CartProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
