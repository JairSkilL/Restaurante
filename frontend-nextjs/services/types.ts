export const CATEGORIES = {
  entrada: 'Entradas',
  plato_principal: 'Platos principales',
  postre: 'Postres',
  bebida: 'Bebidas',
} as const;

export type Category = keyof typeof CATEGORIES;

export const STATUS_LABELS = {
  pendiente: 'Pendiente',
  confirmado: 'Confirmado',
  en_preparacion: 'En preparación',
  listo: 'Listo',
  entregado: 'Entregado',
  cancelado: 'Cancelado',
} as const;

export type OrderStatus = keyof typeof STATUS_LABELS;

export const TAG_LABELS = {
  mas_vendido: 'Más vendido',
  recomendado: 'Recomendado',
  nuevo: 'Nuevo',
} as const;

export const PAYMENT_LABELS = {
  efectivo: 'Efectivo',
  yape: 'Yape',
  transferencia: 'Transferencia bancaria',
} as const;

export type PaymentMethod = keyof typeof PAYMENT_LABELS;

export interface Product {
  tag?: keyof typeof TAG_LABELS | '';
  _id: string;
  name: string;
  description: string;
  price: number;
  category: Category;
  imageUrl: string;
  available: boolean;
}

export interface Order {
  _id: string;
  number?: number;
  reference?: string;
  paymentMethod?: PaymentMethod;
  items: { product: string; name: string; price: number; quantity: number }[];
  total: number;
  status: OrderStatus;
  type: 'delivery' | 'recojo' | 'mesa';
  estado_pago?: 'pendiente' | 'verificado';
  deliveryFee?: number;
  deliveryDistance?: number;
  address: string;
  notes: string;
  createdAt: string;
}

export interface Page<T> {
  data: T[];
  total: number;
  page: number;
  pages: number;
}

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: 'admin' | 'mozo' | 'cocina' | 'cliente';
  mustChangePassword?: boolean;
}

export interface DeliveryQuote {
  lat: number;
  lng: number;
  displayName?: string;
  distanceMeters: number;
  fee: number;
}

export interface Session {
  token: string;
  user: SessionUser;
}

export const orderCode = (order: Order) =>
  `#${order.number ? String(order.number).padStart(3, '0') : order._id.slice(-6).toUpperCase()}`;

export const money = (value: number) => `S/ ${value.toFixed(2)}`;

export const formatDate = (value: string) =>
  new Date(value).toLocaleString('es-PE', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'America/Lima',
  });
