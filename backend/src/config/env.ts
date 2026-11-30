import 'dotenv/config';

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Falta la variable de entorno ${name}`);
  return value;
}

function optionalNumber(name: string): number | undefined {
  const raw = process.env[name];
  if (!raw) return undefined;
  const value = Number(raw);
  if (Number.isNaN(value)) throw new Error(`${name} debe ser un número`);
  return value;
}

const jwtSecret = required('JWT_SECRET');
if (jwtSecret.length < 32) {
  throw new Error('JWT_SECRET debe tener al menos 32 caracteres');
}

export const env = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: Number(process.env.PORT ?? 4000),
  mongoUri: required('MONGODB_URI'),
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '2h',
  corsOrigins: required('CORS_ORIGINS').split(',').map((origin) => origin.trim()),
  // Ubicación del restaurante (origen del delivery)
  restaurantLat: optionalNumber('RESTAURANT_LAT'),
  restaurantLng: optionalNumber('RESTAURANT_LNG'),
  nominatimUserAgent: process.env.NOMINATIM_USER_AGENT ?? 'RestauranteJair/1.0',
  // Notificaciones push (opcionales: sin claves, las notificaciones se desactivan)
  vapidPublicKey: process.env.VAPID_PUBLIC_KEY ?? '',
  vapidPrivateKey: process.env.VAPID_PRIVATE_KEY ?? '',
  vapidSubject: process.env.VAPID_SUBJECT ?? 'mailto:admin@example.com',
};
