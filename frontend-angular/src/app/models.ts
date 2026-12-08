export type Role = 'admin' | 'mozo' | 'cocina' | 'cliente';
export type Category = 'entrada' | 'plato_principal' | 'postre' | 'bebida';
export type OrderStatus =
  | 'pendiente' | 'confirmado' | 'en_preparacion' | 'listo' | 'entregado' | 'cancelado';
export type OrderType = 'delivery' | 'recojo' | 'mesa';
export type PaymentMethod = 'efectivo' | 'yape' | 'transferencia';
export type PaymentState = 'pendiente' | 'verificado';
export type MesaEstado = 'libre' | 'ocupada' | 'por_cobrar';

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: Role;
  mustChangePassword: boolean;
}
export interface Session { token: string; user: SessionUser; }

export interface User {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  role: Role;
  active: boolean;
  mustChangePassword?: boolean;
}

export interface ProductInput {
  name: string;
  description: string;
  price: number;
  category: Category;
  imageUrl: string;
  available: boolean;
  tag: '' | 'mas_vendido' | 'recomendado' | 'nuevo';
  isStockTracked?: boolean;
  stock?: number;
  stockMinimo?: number;
  unit?: string;
}
export interface Product extends ProductInput { _id: string; }

export interface Order {
  _id: string;
  number?: number;
  customer: { _id: string; name: string; email?: string; phone?: string } | null;
  mesa_id?: { _id: string; numero: number } | null;
  items: { name: string; price: number; quantity: number }[];
  total: number;
  status: OrderStatus;
  type: OrderType;
  address: string;
  reference?: string;
  deliveryFee?: number;
  deliveryDistance?: number;
  paymentMethod?: PaymentMethod;
  estado_pago: PaymentState;
  comprobante_pago?: string;
  notes: string;
  createdAt: string;
}

export interface Mesa {
  _id: string;
  numero: number;
  estado: MesaEstado;
  ocupadaDesde?: string;
  unpaid: { _id: string; total: number; status: OrderStatus; proofSent: boolean }[];
}

export interface StockItem extends Product { stock: number; stockMinimo: number; unit: string; isStockTracked: boolean; }
export interface Movement {
  _id: string;
  type: 'entrada' | 'salida' | 'ajuste';
  quantity: number;
  previousStock: number;
  newStock: number;
  reason: string;
  date: string;
  productId: { _id: string; name: string; unit: string } | null;
  userId: { _id: string; name: string } | null;
}

export interface Page<T> { data: T[]; total: number; page: number; pages: number; }

export type PeriodKey = 'hoy' | 'semana' | 'mes' | 'anio' | 'custom';

export interface Totals {
  byStatus: Record<OrderStatus, number>;
  orders: number;
  delivered: number;
  cancelled: number;
  sales: number;
  avgTicket: number;
}

export interface RecentOrder {
  _id: string;
  number: number;
  type: OrderType;
  mesa: number | null;
  customer: string | null;
  status: OrderStatus;
  total: number;
  createdAt: string;
}

export interface Summary {
  range: {
    period: PeriodKey;
    from: string;
    to: string;
    today: string;
    granularity: 'hour' | 'day' | 'week' | 'month';
    previousFrom: string;
    previousTo: string;
  };
  users: number;
  products: number;
  totals: Totals;
  previous: Totals;
  changes: { orders: number | null; sales: number | null; avgTicket: number | null; cancelled: number | null };
  chart: { labels: string[]; keys: string[]; sales: number[]; previous: (number | null)[] };
  recent: RecentOrder[];
  topDishes: { name: string; quantity: number }[];
  alerts: {
    lowStock: { _id: string; name: string; stock: number; stockMinimo: number; unit: string }[];
    pendingPayments: { _id: string; total: number; createdAt: string; type: OrderType }[];
    longTables: { _id: string; numero: number; estado: MesaEstado; ocupadaDesde: string }[];
  };
}

export type NotificationType =
  | 'pedido_nuevo' | 'pedido_cancelado' | 'pedido_listo' | 'cuenta_solicitada' | 'stock_bajo' | 'pago_pendiente';

export interface AppNotification {
  _id: string;
  type: NotificationType;
  severity: 'info' | 'success' | 'warning' | 'danger';
  title: string;
  message: string;
  entity?: string;
  entityId?: string;
  createdAt: string;
  read: boolean;
}
export interface NotificationPage extends Page<AppNotification> { unread: number; }
