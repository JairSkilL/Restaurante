import type { Metadata } from 'next';
import { SITE } from '@/services/site';

export const metadata: Metadata = { title: 'Política de privacidad' };

export default function Privacidad() {
  return (
    <article className="legal">
      <h1>Política de privacidad</h1>
      <p className="muted">Última actualización: {SITE.updated}</p>
      <p className="note">Texto base redactado según la Ley N.° 29733 de Protección de Datos Personales del Perú. Revísalo con un asesor legal antes de publicarlo.</p>

      <h2>1. Responsable del tratamiento</h2>
      <p>{SITE.legalName}, RUC {SITE.ruc}, con domicilio en {SITE.address} (en adelante, «{SITE.name}»). Contacto: <a href={`mailto:${SITE.email}`}>{SITE.email}</a>.</p>

      <h2>2. Datos que recogemos</h2>
      <ul>
        <li>Datos de cuenta: nombre, correo electrónico, teléfono y contraseña (guardada de forma cifrada).</li>
        <li>Datos del pedido: platos, notas, tipo de pedido, método de pago y, si pagas con Yape o transferencia, el comprobante que nos envías.</li>
        <li>Datos de entrega: dirección y coordenadas aproximadas para calcular la distancia y el costo de delivery.</li>
        <li>Datos técnicos: suscripción de notificaciones de tu dispositivo y preferencias de sonido y vibración.</li>
      </ul>

      <h2>3. Para qué los usamos</h2>
      <ul>
        <li>Preparar, entregar y cobrar tus pedidos, y avisarte del estado de cada uno.</li>
        <li>Atender consultas, reclamos y cumplir obligaciones legales y tributarias.</li>
        <li>Mantener la seguridad del sitio y prevenir fraudes.</li>
      </ul>
      <p>No vendemos tus datos ni los usamos para publicidad de terceros.</p>

      <h2>4. Servicios de terceros</h2>
      <p>Para operar el sitio usamos proveedores que pueden procesar datos por nuestra cuenta: alojamiento (Vercel y Render), base de datos (MongoDB Atlas), mapas y cálculo de rutas (OpenStreetMap, Nominatim y OSRM) y el servicio de notificaciones push de tu navegador (Google, Apple o Mozilla).</p>

      <h2>5. Almacenamiento en tu dispositivo</h2>
      <p>Guardamos en tu navegador (localStorage) tu sesión, tu carrito y tus preferencias de sonido y vibración. No usamos cookies de publicidad.</p>

      <h2>6. Conservación</h2>
      <p>Conservamos tus datos mientras tengas cuenta y el tiempo necesario para cumplir obligaciones legales. Puedes pedir su eliminación escribiéndonos.</p>

      <h2>7. Tus derechos</h2>
      <p>Puedes ejercer tus derechos de acceso, rectificación, cancelación y oposición escribiendo a <a href={`mailto:${SITE.email}`}>{SITE.email}</a>. Si consideras que no atendimos tu solicitud, puedes acudir a la Autoridad Nacional de Protección de Datos Personales.</p>

      <h2>8. Cambios</h2>
      <p>Publicaremos aquí cualquier cambio a esta política con su fecha de actualización.</p>
    </article>
  );
}
