// Datos del negocio que se muestran en el pie de página y en las páginas legales.
// Se configuran en .env.local (NEXT_PUBLIC_*); nunca pongas aquí datos privados.
const env = (value: string | undefined, fallback: string) => (value && value.trim() ? value.trim() : fallback);

export const SITE = {
  name: env(process.env.NEXT_PUBLIC_BUSINESS_NAME, 'Restaurante Jair'),
  legalName: env(process.env.NEXT_PUBLIC_LEGAL_NAME, '[RAZÓN SOCIAL]'),
  ruc: env(process.env.NEXT_PUBLIC_RUC, '[RUC]'),
  address: env(process.env.NEXT_PUBLIC_ADDRESS, '[Dirección del local]'),
  hours: env(process.env.NEXT_PUBLIC_HOURS, 'Lunes a domingo, 12:00 a 22:00'),
  email: env(process.env.NEXT_PUBLIC_CONTACT_EMAIL, 'contacto@tudominio.com'),
  phone: env(process.env.NEXT_PUBLIC_CONTACT_PHONE, '+51 999 999 999'),
  whatsapp: env(process.env.NEXT_PUBLIC_WHATSAPP_NUMBER, '51TUNUMERO'),
  instagram: env(process.env.NEXT_PUBLIC_INSTAGRAM_URL, 'https://www.instagram.com/'),
  updated: '8 de diciembre de 2026',
};

export const whatsappLink = (text = 'Hola, quisiera hacer una consulta.') =>
  `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(text)}`;
