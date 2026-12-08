import type { Metadata } from 'next';
import { SITE, whatsappLink } from '@/services/site';

export const metadata: Metadata = { title: 'Contacto' };

export default function Contacto() {
  return (
    <article className="legal">
      <h1>Contacto</h1>
      <p>Estamos para ayudarte con tus pedidos, reservas y consultas.</p>
      <ul>
        <li><b>Dirección:</b> {SITE.address}</li>
        <li><b>Horario:</b> {SITE.hours}</li>
        <li><b>Teléfono:</b> <a href={`tel:${SITE.phone.replace(/\s/g, '')}`}>{SITE.phone}</a></li>
        <li><b>Correo:</b> <a href={`mailto:${SITE.email}`}>{SITE.email}</a></li>
        <li><b>WhatsApp:</b> <a href={whatsappLink()} target="_blank" rel="noopener noreferrer">Escríbenos</a></li>
        <li><b>Instagram:</b> <a href={SITE.instagram} target="_blank" rel="noopener noreferrer">Síguenos</a></li>
      </ul>
    </article>
  );
}
