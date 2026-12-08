'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CATEGORIES, type Category, type Product } from '@/services/types';
import MenuCard from './MenuCard';
import MiniCart from './MiniCart';

const normalize = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// Distancia que ocupan el encabezado fijo y la barra de categorías fija
function stickyOffset() {
  const header = document.querySelector('header')?.getBoundingClientRect().height ?? 0;
  const bar = document.querySelector('.menu-bar')?.getBoundingClientRect().height ?? 0;
  return header + bar;
}

export default function MenuView({ products }: { products: Product[] }) {
  const [query, setQuery] = useState('');
  const [active, setActive] = useState<Category | ''>('');
  const locked = useRef(false);
  const lockTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const pills = useRef<HTMLDivElement>(null);

  const sections = useMemo(() => {
    const q = normalize(query.trim());
    const match = (p: Product) => !q || normalize(`${p.name} ${p.description}`).includes(q);
    return (Object.keys(CATEGORIES) as Category[])
      .map((key) => ({ key, label: CATEGORIES[key], items: products.filter((p) => p.category === key && match(p)) }))
      .filter((s) => s.items.length > 0);
  }, [products, query]);

  // El encabezado fijo puede cambiar de alto; la barra de categorías se pega justo debajo
  useEffect(() => {
    const setHeight = () => {
      const h = document.querySelector('header')?.getBoundingClientRect().height ?? 62;
      document.documentElement.style.setProperty('--header-h', `${h}px`);
    };
    setHeight();
    window.addEventListener('resize', setHeight);
    return () => window.removeEventListener('resize', setHeight);
  }, []);

  // Scroll-spy: la categoría marcada es la que está bajo las barras fijas
  const update = useCallback(() => {
    if (locked.current || !sections.length) return;
    const line = stickyOffset() + 28;
    let current = sections[0].key;
    for (const s of sections) {
      const el = document.getElementById(`cat-${s.key}`);
      if (el && el.getBoundingClientRect().top <= line) current = s.key;
    }
    // Al llegar al final de la página, la última categoría aunque sea corta
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) current = sections[sections.length - 1].key;
    setActive(current);
  }, [sections]);

  useEffect(() => {
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [update]);

  // La categoría activa se mantiene visible dentro de la barra horizontal
  useEffect(() => {
    const box = pills.current;
    const button = box?.querySelector<HTMLElement>(`[data-cat="${active}"]`);
    if (box && button) box.scrollTo({ left: button.offsetLeft - (box.clientWidth - button.clientWidth) / 2, behavior: 'smooth' });
  }, [active]);

  function goTo(key: Category) {
    const el = document.getElementById(`cat-${key}`);
    if (!el) return;
    // Mientras dura el desplazamiento no se recalcula, para que la marca no parpadee por el camino
    locked.current = true;
    clearTimeout(lockTimer.current);
    lockTimer.current = setTimeout(() => { locked.current = false; update(); }, 800);
    setActive(key);
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - stickyOffset() - 12, behavior: 'smooth' });
  }

  return (
    <div className="menu-layout">
      <div className="menu-main">
        <div className="menu-bar">
          <div className="menu-pills" ref={pills} role="tablist" aria-label="Categorías">
            {sections.map((s) => (
              <button key={s.key} type="button" role="tab" data-cat={s.key} aria-selected={active === s.key}
                className={active === s.key ? 'on' : ''} onClick={() => goTo(s.key)}>
                {s.label}
              </button>
            ))}
          </div>
          <label className="menu-search">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar plato" maxLength={60} aria-label="Buscar plato" />
          </label>
        </div>

        {sections.length === 0 && <p className="muted">No encontramos platos con “{query}”.</p>}
        {sections.map((s) => (
          <section key={s.key} id={`cat-${s.key}`} className="menu-section">
            <h2>{s.label}</h2>
            <div className="mgrid">
              {s.items.map((p) => <MenuCard key={p._id} product={p} />)}
            </div>
          </section>
        ))}
      </div>
      <MiniCart />
    </div>
  );
}
