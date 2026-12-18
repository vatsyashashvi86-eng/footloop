import { Link } from 'react-router-dom';
import { categoryLabel, formatPrice } from '../lib/format.js';

// One shoe in the grid. Shows every size at a glance: crossed-out = sold out.
export default function ProductCard({ product, selectedSize }) {
  const inStock = product.sizes.some((s) => s.stock > 0);

  return (
    <Link
      to={`/product/${product.id}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white transition hover:-translate-y-0.5 hover:shadow-lg focus-visible:-translate-y-0.5"
    >
      <div className="relative aspect-[10/7] overflow-hidden bg-zinc-100">
        <img
          src={product.image_url}
          alt={`${product.brand} ${product.name}`}
          loading="lazy"
          className={`h-full w-full object-cover transition duration-300 group-hover:scale-105 ${inStock ? '' : 'opacity-50 grayscale'}`}
        />
        <span className="absolute left-2 top-2 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-zinc-700 backdrop-blur">
          {categoryLabel(product.category)}
        </span>
        {!inStock && (
          <span className="absolute right-2 top-2 rounded-full bg-ink px-2.5 py-1 text-[11px] font-bold uppercase text-white">Sold out</span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-3 sm:p-4">
        <p className="text-xs font-bold uppercase tracking-wider text-zinc-500">{product.brand}</p>
        <h3 className="mt-0.5 line-clamp-2 text-[15px] font-bold leading-snug sm:text-base">{product.name}</h3>
        <p className="mt-1 text-lg font-extrabold">{formatPrice(product.price)}</p>

        <ul className="mt-3 flex flex-wrap gap-1" aria-label="Sizes (UK)">
          {product.sizes.map((s) => (
            <li
              key={s.size}
              title={s.stock > 0 ? `UK ${s.size} in stock` : `UK ${s.size} sold out`}
              className={`rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${
                s.stock === 0
                  ? 'bg-zinc-100 text-zinc-400 line-through'
                  : Number(selectedSize) === s.size
                    ? 'bg-ink text-volt'
                    : 'bg-zinc-100 text-zinc-700'
              }`}
            >
              {s.size}
            </li>
          ))}
        </ul>
      </div>
    </Link>
  );
}

export function ProductCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white" aria-hidden="true">
      <div className="aspect-[10/7] animate-pulse bg-zinc-200" />
      <div className="space-y-2 p-4">
        <div className="h-3 w-1/4 animate-pulse rounded bg-zinc-200" />
        <div className="h-4 w-3/4 animate-pulse rounded bg-zinc-200" />
        <div className="h-5 w-1/3 animate-pulse rounded bg-zinc-200" />
        <div className="h-5 w-full animate-pulse rounded bg-zinc-100" />
      </div>
    </div>
  );
}
