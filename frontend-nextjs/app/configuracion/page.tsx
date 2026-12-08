import type { Metadata } from 'next';
import RequireAuth from '@/components/RequireAuth';
import SettingsPanel from '@/components/SettingsPanel';

export const metadata: Metadata = { title: 'Configuración' };

export default function Configuracion() {
  return (
    <RequireAuth>
      <SettingsPanel />
    </RequireAuth>
  );
}
