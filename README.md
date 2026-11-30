# Plataforma de pedidos para restaurante

Estado: **backend**, **panel Angular 16** y **web de clientes Next.js** escritos. Pendiente: despliegue.

## Instalación de la web de clientes (Next.js)

Requiere Node.js 20.9 o superior. Con el backend en ejecución:

```bash
cd frontend-nextjs
npm install
cp .env.example .env.local
npm run dev              # http://localhost:3000
```

Producción: `npm run build` y `npm start`. Define `NEXT_PUBLIC_API_URL` antes de compilar
y agrega la URL publicada a `CORS_ORIGINS` en el backend.

- Estado global con Context API: `AuthContext` (sesión) y `CartContext` (carrito, con `useReducer`).
- El menú y el detalle de platos se generan en el servidor, con datos reutilizados hasta 30 segundos.
- `next/image` optimiza las imágenes de `images.unsplash.com` y `res.cloudinary.com`;
  las de otros dominios se muestran sin optimizar.
- La sesión se guarda en `localStorage`. Es sencillo para este proyecto, pero un script
  inyectado (XSS) podría leer el token; una cookie `HttpOnly` reduce ese riesgo.

## Instalación del panel Angular

Requiere Node.js 18 (Angular 16). Con el backend en ejecución:

```bash
cd frontend-angular
npm install
npm start                # http://localhost:4200
```

Inicia sesión con el administrador creado con `npm run seed:admin`.
La URL local de la API está en `src/environments/environment.development.ts`.
Antes de desplegar, coloca la URL pública en `src/environments/environment.ts`
y agrega la URL del panel a `CORS_ORIGINS` en el backend.
La sesión se guarda en `sessionStorage` y se pierde al cerrar la pestaña.

## Instalación del backend

Requisitos: Node.js 20 o superior y MongoDB (local o MongoDB Atlas).

```bash
cd backend
npm install
cp .env.example .env     # completa JWT_SECRET, ADMIN_EMAIL y ADMIN_PASSWORD
npm run seed:admin       # crea el primer administrador
npm run dev              # http://localhost:4000/api/health
```

Producción: `npm install --include=dev && npm run build` y luego `npm start`.
Define las variables en el panel del servicio de alojamiento, con `NODE_ENV=production`.
Nunca subas el archivo `.env` a GitHub.

## Arquitectura

`ruta → middleware (autenticación y rol) → controlador (valida con Zod) → modelo Mongoose`

## Colecciones

| Colección | Campos principales | Relación |
|---|---|---|
| users | name, email (único), passwordHash, role, active, tokenVersion | |
| products | name, description, price, category, imageUrl, available | |
| orders | customer, items[], total, status, type, address, notes | `customer` → users, `items.product` → products |

## Endpoints (prefijo `/api`)

Las rutas privadas requieren `Authorization: Bearer <token>`.

| Método | Ruta | Acceso |
|---|---|---|
| GET | /health | Público |
| POST | /auth/register, /auth/login | Público |
| GET | /auth/me | Con sesión |
| POST | /auth/logout | Con sesión |
| GET | /products, /products/:id | Público (solo disponibles) |
| GET | /products/admin | Admin |
| POST | /products | Admin |
| PUT, DELETE | /products/:id | Admin |
| POST | /orders | Cliente |
| GET | /orders, /orders/:id | Cliente (los suyos) o admin |
| PATCH | /orders/:id/status | Admin; el cliente solo cancela pendientes |
| GET | /users | Admin |
| PATCH, DELETE | /users/:id | Admin (DELETE desactiva) |
| GET | /dashboard | Admin |

Filtros de platos: `search`, `category`, `minPrice`, `maxPrice`, `page`, `limit`.
Filtros de pedidos: `status`, `page`, `limit`.
Categorías: `entrada`, `plato_principal`, `postre`, `bebida`.

### Ejemplo: crear un pedido

```json
{
  "items": [{ "productId": "ID_DEL_PLATO", "quantity": 2 }],
  "type": "delivery",
  "address": "Av. Ejemplo 123",
  "notes": "Sin cebolla"
}
```

## Estados del pedido

`pendiente → confirmado → en_preparacion → listo → entregado`

Solo se puede pasar a `cancelado` desde `pendiente` o `confirmado`.

## Decisiones de seguridad

- Contraseñas con hash bcrypt; el hash no se devuelve en las respuestas.
- El registro público siempre crea clientes.
- Cerrar sesión invalida los tokens del usuario en todos sus dispositivos.
- El total del pedido se calcula en el servidor con los precios de la base de datos.
- CORS limitado a orígenes configurados, cabeceras con Helmet y límite de intentos en registro y login.

## Nuevas funciones (bloques 1 a 7)

### Roles y paneles
`admin`, `mozo`, `cocina` (usan el panel Angular, cada uno entra a su pantalla) y `cliente` (web Next.js).
Los roles de personal los asigna el administrador en **Usuarios > Editar**.

| Ruta Angular | Roles | Qué hace |
|---|---|---|
| `/dashboard` | admin | Métricas, alertas y widget "Estado de Mesas" |
| `/mozos` | admin, mozo | Mapa de 16 mesas (4x4), toma de pedido, cobro efectivo/Yape |
| `/cocina` | admin, cocina | KDS de 3 columnas |
| `/pedidos` | admin | Filtro por tipo, comprobante y "Confirmar Pago" |
| `/inventario` | admin | Stock, movimientos y kardex |
| `/usuarios` | admin | Búsqueda por celular, clave temporal, activar/desactivar |

### Endpoints nuevos
- Mozo: `GET /mesas`, `GET /mozos/mesas`, `PATCH /mozos/mesas/:id/estado`, `POST /mozos/pedidos`, `POST /mozos/pedidos/:id/pago-yape`, `POST /mozos/pedidos/:id/pago-efectivo` (admin y mozo).
- Cocina: `GET /cocina/pedidos` (admin y cocina).
- Pagos: `PATCH /orders/:id/confirmar-pago` (admin), `GET /orders/:id/comprobante`.
- Usuarios: `GET /users?q=`, `POST /users/:id/reset-password`, `PATCH /users/:id/status`, `POST /auth/change-temp-password`, `GET /audit`.
- Inventario: `GET /inventory`, `POST /inventory/adjust`, `GET /inventory/movements`.
- Delivery: `POST /delivery/quote`. Push: `GET /push/public-key`, `POST /push/subscribe`. Tiempo real: `GET /events` (SSE).
- Todas las respuestas usan `{ success, data, error: { code, message } }`.

### Variables de entorno nuevas
Backend: `RESTAURANT_LAT`, `RESTAURANT_LNG`, `NOMINATIM_USER_AGENT`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`.
Genera las claves VAPID con `npx web-push generate-vapid-keys` (la pública también es la que usa el navegador; la privada nunca se comparte).
Next.js: `NEXT_PUBLIC_YAPE_QR_URL`, `NEXT_PUBLIC_YAPE_NAME`, `NEXT_PUBLIC_WHATSAPP_NUMBER`, `NEXT_PUBLIC_RESTAURANT_LAT/LNG`.
Angular: `yapeName` y `yapeQr` en `src/environments/*.ts`; reemplaza `src/assets/yape-qr.svg` y `public/yape-qr.svg` por tu QR real.

### Mesas
Las 16 mesas se crean solas al iniciar el backend (idempotente). También: `npm run seed:mesas`.

### Delivery
Tarifa por distancia real por carretera (OSRM) de la dirección geocodificada con Nominatim: hasta 200 m S/ 2, 800 m S/ 3, 1200 m S/ 5, 2200 m S/ 6; más lejos se rechaza. Se guarda en caché 30 días. El costo se recalcula siempre en el servidor.

### Notas
- El comprobante de Yape se guarda en MongoDB (colección `proofs`), no en disco, porque el disco de Render gratuito se borra.
- Las notificaciones push necesitan HTTPS (Vercel lo da) y funcionan en Android/escritorio; en iPhone solo con la app instalada en la pantalla de inicio.
