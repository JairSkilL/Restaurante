import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { environment } from '../environments/environment';
import {
  Mesa, MesaEstado, Movement, NotificationPage, Order, OrderStatus, Page, Product, ProductInput, StockItem, Summary, User,
} from '../app/models';

// Omite los filtros vacíos
function toParams(values: Record<string, string | number | null | undefined>) {
  let params = new HttpParams();
  for (const [key, value] of Object.entries(values)) {
    if (value !== null && value !== undefined && value !== '') params = params.set(key, value);
  }
  return params;
}

@Injectable({ providedIn: 'root' })
export class ApiService {
  private http = inject(HttpClient);
  private url = environment.apiUrl;

  summary(filters: Record<string, string | null> = {}) {
    return this.http.get<Summary>(`${this.url}/dashboard`, { params: toParams(filters) });
  }

  // Notificaciones del administrador
  notifications(filters: Record<string, string | number | null> = {}) {
    return this.http.get<NotificationPage>(`${this.url}/notifications`, { params: toParams(filters) });
  }
  markNotificationRead(id: string) { return this.http.patch<{ read: boolean }>(`${this.url}/notifications/${id}/read`, {}); }
  pushPublicKey() { return this.http.get<{ enabled: boolean; publicKey: string }>(`${this.url}/push/public-key`); }
  pushSubscribe(subscription: unknown) { return this.http.post<void>(`${this.url}/push/subscribe`, subscription); }
  pushUnsubscribe(endpoint: string) { return this.http.post<void>(`${this.url}/push/unsubscribe`, { endpoint }); }
  pushPreferences(endpoint: string, sound: boolean, vibrate: boolean) {
    return this.http.patch<void>(`${this.url}/push/preferences`, { endpoint, sound, vibrate });
  }
  pushTest() { return this.http.post<{ sent: boolean; reason?: string }>(`${this.url}/push/test`, {}); }
  markAllNotificationsRead() { return this.http.post<{ updated: number }>(`${this.url}/notifications/read-all`, {}); }

  // Carta
  menu(filters: Record<string, string | number | null> = {}) {
    return this.http.get<Page<Product>>(`${this.url}/products`, { params: toParams({ limit: 50, ...filters }) });
  }
  products(filters: Record<string, string | number | null>) {
    return this.http.get<Page<Product>>(`${this.url}/products/admin`, { params: toParams(filters) });
  }
  createProduct(data: ProductInput) { return this.http.post<Product>(`${this.url}/products`, data); }
  updateProduct(id: string, data: ProductInput) {
    return this.http.put<Product>(`${this.url}/products/${id}`, data);
  }
  deleteProduct(id: string) { return this.http.delete<void>(`${this.url}/products/${id}`); }

  // Pedidos
  orders(filters: Record<string, string | number | null>) {
    return this.http.get<Page<Order>>(`${this.url}/orders`, { params: toParams(filters) });
  }
  order(id: string) { return this.http.get<Order>(`${this.url}/orders/${id}`); }
  setStatus(id: string, status: OrderStatus) {
    return this.http.patch<Order>(`${this.url}/orders/${id}/status`, { status });
  }
  proof(id: string) { return this.http.get<{ dataUrl: string }>(`${this.url}/orders/${id}/comprobante`); }
  confirmPayment(id: string) { return this.http.patch<Order>(`${this.url}/orders/${id}/confirmar-pago`, {}); }

  // Mozo
  mesas() { return this.http.get<Mesa[]>(`${this.url}/mesas`); }
  setMesaEstado(id: string, estado: MesaEstado) {
    return this.http.patch(`${this.url}/mozos/mesas/${id}/estado`, { estado });
  }
  createMesaOrder(mesaId: string, items: { productId: string; quantity: number }[], notes: string) {
    return this.http.post<Order>(`${this.url}/mozos/pedidos`, { mesaId, items, notes });
  }
  payCash(orderId: string) { return this.http.post<Order>(`${this.url}/mozos/pedidos/${orderId}/pago-efectivo`, {}); }
  payYape(orderId: string, comprobante: string) {
    return this.http.post<Order>(`${this.url}/mozos/pedidos/${orderId}/pago-yape`, { comprobante });
  }

  // Cocina
  kitchenOrders() { return this.http.get<Order[]>(`${this.url}/cocina/pedidos`); }

  // Usuarios
  users(q = '') { return this.http.get<User[]>(`${this.url}/users`, { params: toParams({ q }) }); }
  updateUser(id: string, data: Pick<User, 'name' | 'role' | 'active'>) {
    return this.http.patch(`${this.url}/users/${id}`, data);
  }
  setUserStatus(id: string, active: boolean) {
    return this.http.patch<{ id: string; active: boolean }>(`${this.url}/users/${id}/status`, { active });
  }
  resetPassword(id: string) {
    return this.http.post<{ temporaryPassword: string; user: { id: string; name: string; email: string; phone?: string } }>(
      `${this.url}/users/${id}/reset-password`, {});
  }
  deleteUser(id: string) { return this.http.delete<void>(`${this.url}/users/${id}/permanent`); }

  // Inventario
  stock(filters: Record<string, string | number | null>) {
    return this.http.get<Page<StockItem>>(`${this.url}/inventory`, { params: toParams(filters) });
  }
  adjustStock(data: { productId: string; type: 'entrada' | 'salida' | 'ajuste'; quantity: number; reason: string }) {
    return this.http.post(`${this.url}/inventory/adjust`, data);
  }
  movements(filters: Record<string, string | number | null>) {
    return this.http.get<Page<Movement>>(`${this.url}/inventory/movements`, { params: toParams(filters) });
  }
}
