import type { Metadata } from 'next';
import ChangePassword from '@/components/ChangePassword';

export const metadata: Metadata = { title: 'Cambiar contraseña' };

export default function ChangePasswordPage() {
  return <ChangePassword />;
}
