import type { Metadata } from 'next';
import { SITE } from '@/services/site';

export const metadata: Metadata = { title: 'Libro de reclamaciones' };

export default function Reclamaciones() {
  return (
    <article className="legal">
      <h1>Libro de reclamaciones</h1>
      <p className="note">Esta página es informativa. El Libro de Reclamaciones virtual oficial debe seguir el formato que exige INDECOPI; reemplaza este texto por el formulario oficial cuando lo tengas.</p>
      <p>Si tuviste un problema con tu pedido, escríbenos a <a href={`mailto:${SITE.email}`}>{SITE.email}</a> o llama al {SITE.phone} indicando tu nombre, tu código de pedido y el detalle. Respondemos en un plazo máximo de 30 días calendario.</p>
      <p>{SITE.legalName} · RUC {SITE.ruc} · {SITE.address}</p>
    </article>
  );
}
