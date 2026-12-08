import type { Metadata } from 'next';
import { SITE } from '@/services/site';

export const metadata: Metadata = { title: 'Términos y condiciones' };

export default function Terminos() {
  return (
    <article className="legal">
      <h1>Términos y condiciones</h1>
      <p className="muted">Última actualización: {SITE.updated}</p>
      <p className="note">Texto base. Revísalo con un asesor legal y ajústalo a tu operación real.</p>

      <h2>1. Aceptación</h2>
      <p>Al usar este sitio y hacer un pedido aceptas estos términos. Si no estás de acuerdo, no uses el servicio.</p>

      <h2>2. Cuenta</h2>
      <p>Debes dar datos verdaderos y mantener tu contraseña en reserva. Eres responsable de la actividad realizada con tu cuenta.</p>

      <h2>3. Pedidos y precios</h2>
      <ul>
        <li>Los precios están en soles (S/). El total final se muestra antes de confirmar.</li>
        <li>El pedido queda confirmado cuando el restaurante lo acepta; puede rechazarse si un plato no está disponible.</li>
        <li>Las fotos son referenciales.</li>
      </ul>

      <h2>4. Delivery y recojo</h2>
      <p>El costo de delivery depende de la distancia y se muestra antes de pagar. Los tiempos son estimados. En recojo, presenta tu código de pedido.</p>

      <h2>5. Pagos</h2>
      <p>Aceptamos efectivo, Yape y transferencia. En Yape y transferencia el pedido se prepara una vez verificado el comprobante.</p>

      <h2>6. Cancelaciones</h2>
      <p>Puedes cancelar mientras el pedido esté pendiente. Una vez en preparación, no es posible cancelarlo.</p>

      <h2>7. Alergias</h2>
      <p>Si tienes alergias o restricciones alimentarias, avísanos por WhatsApp o en las notas del pedido antes de confirmar.</p>

      <h2>8. Reclamos</h2>
      <p>Cuentas con nuestro <a href="/reclamaciones">Libro de reclamaciones</a> y con el correo <a href={`mailto:${SITE.email}`}>{SITE.email}</a>.</p>

      <h2>9. Ley aplicable</h2>
      <p>Estos términos se rigen por las leyes del Perú.</p>
    </article>
  );
}
