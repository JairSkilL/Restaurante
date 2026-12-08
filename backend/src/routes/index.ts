import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import * as admin from '../controllers/admin.controller';
import * as auth from '../controllers/auth.controller';
import * as cocina from '../controllers/cocina.controller';
import * as dashboard from '../controllers/dashboard.controller';
import * as delivery from '../controllers/delivery.controller';
import * as events from '../controllers/events.controller';
import * as inventory from '../controllers/inventory.controller';
import * as notifications from '../controllers/notification.controller';
import * as mozo from '../controllers/mozo.controller';
import * as orders from '../controllers/order.controller';
import * as payment from '../controllers/payment.controller';
import * as products from '../controllers/product.controller';
import * as push from '../controllers/push.controller';
import * as users from '../controllers/user.controller';
import { requireAdmin, requireAuth, requireCocina, requireMozo, requireRole, requireStaff } from '../middleware/auth';
import { errorBody } from '../utils/response';

const router = Router();
const adminOnly = [requireAuth, requireAdmin];

const limiter = (limit: number, windowMs: number, message: string) =>
  rateLimit({
    windowMs,
    limit,
    handler: (_req, res) => {
      res.status(429).json(errorBody('RATE_LIMITED', message));
    },
  });
const authLimit = limiter(20, 15 * 60 * 1000, 'Demasiados intentos; espera unos minutos');
const quoteLimit = limiter(30, 60 * 1000, 'Demasiadas consultas de delivery; espera un momento');

// Autenticación
router.post('/auth/register', authLimit, auth.register);
router.post('/auth/login', authLimit, auth.login);
router.get('/auth/me', requireAuth, auth.me);
router.post('/auth/logout', requireAuth, auth.logout);
router.post('/auth/change-temp-password', authLimit, requireAuth, auth.changeTempPassword);

// Carta
router.get('/products', products.listMenu);
router.get('/products/admin', adminOnly, products.listAll); // antes de /:id
router.get('/products/:id', products.getProduct);
router.post('/products', adminOnly, products.createProduct);
router.put('/products/:id', adminOnly, products.updateProduct);
router.delete('/products/:id', adminOnly, products.deleteProduct);

// Inventario
router.get('/inventory', adminOnly, inventory.listStock);
router.get('/inventory/movements', adminOnly, inventory.movements);
router.post('/inventory/adjust', adminOnly, inventory.adjust);

// Pedidos del cliente y del personal
router.post('/orders', requireAuth, requireRole('cliente'), orders.createOrder);
router.get('/orders', requireAuth, orders.listOrders);
router.get('/orders/:id', requireAuth, orders.getOrder);
router.get('/orders/:id/comprobante', requireAuth, orders.getProof);
router.patch('/orders/:id/status', requireAuth, orders.changeStatus);
router.patch('/orders/:id/confirmar-pago', adminOnly, payment.confirmPayment);

// Mozo: mesas, pedidos de mesa y cobros
router.get('/mozos/mesas', requireAuth, requireMozo, mozo.listMesas);
router.patch('/mozos/mesas/:id/estado', requireAuth, requireMozo, mozo.setMesaEstado);
router.post('/mozos/pedidos', requireAuth, requireMozo, mozo.createMesaOrder);
router.post('/mozos/pedidos/:id/pago-yape', requireAuth, requireMozo, payment.payYape);
router.post('/mozos/pedidos/:id/pago-efectivo', requireAuth, requireMozo, payment.payCash);
// El administrador también ve el estado de las mesas (widget del panel)
router.get('/mesas', requireAuth, requireStaff, mozo.listMesas);

// Cocina
router.get('/cocina/pedidos', requireAuth, requireCocina, cocina.activeOrders);

// Usuarios y auditoría (solo administrador)
router.get('/users', adminOnly, admin.listUsers);
router.patch('/users/:id', adminOnly, users.updateUser);
router.patch('/users/:id/status', adminOnly, admin.setStatus);
router.post('/users/:id/reset-password', adminOnly, admin.resetPassword);
router.delete('/users/:id', adminOnly, users.deactivateUser);
router.delete('/users/:id/permanent', adminOnly, users.deleteUser);
router.get('/audit', adminOnly, admin.listAudit);

router.get('/dashboard', requireAuth, requireAdmin, dashboard.getSummary);

// Notificaciones del administrador
router.get('/notifications', adminOnly, notifications.list);
router.post('/notifications/read-all', adminOnly, notifications.markAllRead);
router.patch('/notifications/:id/read', adminOnly, notifications.markRead);

// Delivery, notificaciones y tiempo real
router.post('/delivery/quote', requireAuth, quoteLimit, delivery.quoteDelivery);
router.get('/push/public-key', push.publicKey);
router.post('/push/subscribe', requireAuth, push.subscribe);
router.post('/push/unsubscribe', requireAuth, push.unsubscribe);
router.patch('/push/preferences', requireAuth, push.preferences);
router.post('/push/test', requireAuth, quoteLimit, push.test);
router.get('/events', requireAuth, events.stream);

export default router;
