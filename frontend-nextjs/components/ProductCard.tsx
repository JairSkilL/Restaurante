import Link from 'next/link';
import { CATEGORIES, TAG_LABELS, money, type Product } from '@/services/types';
import AddToCart from './AddToCart';
import DishImage from './DishImage';

export default function ProductCard({ product }: { product: Product }) {
  return (
    <article className="card">
      <div className="media">
        <DishImage src={product.imageUrl} alt={product.name} />
        {product.tag && <span className="tag">{TAG_LABELS[product.tag]}</span>}
      </div>
      <div className="card-body">
        <small className="eyebrow">{CATEGORIES[product.category]}</small>
        <h2>
          <Link href={`/platos/${product._id}`}>{product.name}</Link>
        </h2>
        <p className="description">{product.description}</p>
        <strong className="price">{money(product.price)}</strong>
        <AddToCart product={product} />
      </div>
    </article>
  );
}
