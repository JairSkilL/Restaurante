import Image from 'next/image';
import Link from 'next/link';
import { SITE, whatsappLink } from '@/services/site';

const InstagramIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="1" fill="currentColor" />
  </svg>
);
const WhatsAppIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M3 21l1.7-4.9A9 9 0 1 1 8 19.4L3 21z" />
    <path d="M9 8.5c0 3.5 3 6.5 6.500 6.500l1.200-1.500-2-1-1 .8a5 5 0 0 1-2.300-2.300l.8-1-1-2L9 8.500z" />
  </svg>
);

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-grid">
        <div>
          <div className="footer-brand"><Image src="/logo-panda.svg" alt="" width={36} height={36} />{SITE.name}</div>
          <p>Cocina casera hecha con cariño. Pide en línea y recibe en tu mesa, en el local o en tu casa.</p>
          <div className="social">
            <a href={SITE.instagram} target="_blank" rel="noopener noreferrer" aria-label="Instagram"><InstagramIcon /></a>
            <a href={whatsappLink()} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp"><WhatsAppIcon /></a>
          </div>
        </div>
        <div>
          <h4>Navegación</h4>
          <ul>
            <li><Link href="/">Menú</Link></li>
            <li><Link href="/carrito">Carrito</Link></li>
            <li><Link href="/pedidos">Mis pedidos</Link></li>
            <li><Link href="/configuracion">Configuración</Link></li>
          </ul>
        </div>
        <div>
          <h4>Información legal</h4>
          <ul>
            <li><Link href="/privacidad">Política de privacidad</Link></li>
            <li><Link href="/terminos">Términos y condiciones</Link></li>
            <li><Link href="/reclamaciones">Libro de reclamaciones</Link></li>
            <li><Link href="/contacto">Contacto</Link></li>
          </ul>
        </div>
        <div>
          <h4>Contacto</h4>
          <p>{SITE.address}</p>
          <p>{SITE.hours}</p>
          <p><a href={`tel:${SITE.phone.replace(/\s/g, '')}`}>{SITE.phone}</a></p>
          <p><a href={`mailto:${SITE.email}`}>{SITE.email}</a></p>
        </div>
      </div>
      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} {SITE.legalName} · RUC {SITE.ruc}. Todos los derechos reservados.</span>
        <span>Precios en soles (S/) incluyen IGV cuando corresponda.</span>
      </div>
    </footer>
  );
}
