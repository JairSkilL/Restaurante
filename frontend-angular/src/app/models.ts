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

export interface Summary {
  users: number;
  products: number;
  orders: number;
  sales: number;
  byStatus: Partial<Record<OrderStatus, number>>;
  recent: Order[];
  daily: { date: string; orders: number; sales: number }[];
  topDishes: { name: string; quantity: number }[];
  alerts: {
    lowStock: { _id: string; name: string; stock: number; stockMinimo: number; unit: string }[];
    pendingPayments: { _id: string; total: number; createdAt: string; type: OrderType }[];
    longTables: { _id: string; numero: number; estado: MesaEstado; ocupadaDesde: string }[];
  };
}
