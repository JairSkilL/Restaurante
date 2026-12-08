import { Routes } from '@angular/router';
import { adminGuard, guestGuard, passwordChangeGuard, roleGuard } from '../guards/auth.guards';
import { ChangePasswordComponent } from '../components/change-password.component';
import { CocinaComponent } from '../components/cocina.component';
import { DashboardComponent } from '../components/dashboard.component';
import { InventoryComponent } from '../components/inventory.component';
import { LoginComponent } from '../components/login.component';
import { MozoComponent } from '../components/mozo.component';
import { NotificationsComponent } from '../components/notifications.component';
import { OrdersComponent } from '../components/orders.component';
import { ProductsComponent } from '../components/products.component';
import { RegisterComponent } from '../components/register.component';
import { SettingsComponent } from '../components/settings.component';
import { UsersComponent } from '../components/users.component';

export const routes: Routes = [
  { path: 'login', component: LoginComponent, canActivate: [guestGuard] },
  { path: 'registro', component: RegisterComponent, canActivate: [guestGuard] },
  { path: 'cambiar-clave', component: ChangePasswordComponent, canActivate: [passwordChangeGuard] },
  { path: 'dashboard', component: DashboardComponent, canActivate: [adminGuard] },
  { path: 'mozos', component: MozoComponent, canActivate: [roleGuard('admin', 'mozo')] },
  { path: 'cocina', component: CocinaComponent, canActivate: [roleGuard('admin', 'cocina')] },
  { path: 'platos', component: ProductsComponent, canActivate: [adminGuard] },
  { path: 'inventario', component: InventoryComponent, canActivate: [adminGuard] },
  { path: 'pedidos', component: OrdersComponent, canActivate: [adminGuard] },
  { path: 'notificaciones', component: NotificationsComponent, canActivate: [adminGuard] },
  { path: 'configuracion', component: SettingsComponent, canActivate: [roleGuard('admin', 'mozo', 'cocina')] },
  { path: 'usuarios', component: UsersComponent, canActivate: [adminGuard] },
  { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
  { path: '**', redirectTo: 'dashboard' },
];
