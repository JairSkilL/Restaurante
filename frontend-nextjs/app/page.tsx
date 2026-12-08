import MenuView from '@/components/MenuView';
import { request } from '@/services/api';
import type { Page, Product } from '@/services/types';

// Trae todo el menú (el backend entrega hasta 50 platos por página)
async function loadMenu() {
  const first = await request<Page<Product>>('/products?limit=50&page=1', { next: { revalidate: 30 } });
  const rest = await Promise.all(
    Array.from({ length: Math.min(first.pages, 10) - 1 }, (_, i) =>
      request<Page<Product>>(`/products?limit=50&page=${i + 2}`, { next: { revalidate: 30 } }),
    ),
  );
  return [first, ...rest].flatMap((page) => page.data);
}

export default async function MenuPage() {
  const products = await loadMenu();
  return <MenuView products={products} />;
}
