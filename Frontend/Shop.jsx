import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import FilterDrawer from '../components/FilterDrawer.jsx';
import FilterPanel from '../components/FilterPanel.jsx';
import ProductCard, { ProductCardSkeleton } from '../components/ProductCard.jsx';
import { api } from '../lib/api.js';
import { categoryLabel, formatPrice } from '../lib/format.js';

const SORTS = [
  { value: 'featured', label: 'Featured' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
  { value: 'newest', label: 'Newest' },
];

export default function Shop() {
  // The URL is the single source of truth for filters, so links can be shared
  // and the browser Back button restores the exact view.
  const [params, setParams] = useSearchParams();
  const brands = params.getAll('brand');
  const categories = params.getAll('category');
  const size = params.get('size') || '';
  const minPrice = params.get('minPrice') || '';
  const maxPrice = params.get('maxPrice') || '';
  const sort = params.get('sort') || 'featured';
  const q = params.get('q') || '';

  const [options, setOptions] = useState(null);
  const [data, setData] = useState(null);       // { count, products }
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [drawer, setDrawer] = useState(false);
  const [search, setSearch] = useState(q);

  const update = useCallback((mutate) => {
    setParams((prev) => { const next = new URLSearchParams(prev); mutate(next); return next; }, { replace: true });
  }, [setParams]);

  const toggle = (key, value) => update((n) => {
    const all = n.getAll(key);
    n.delete(key);
    (all.includes(value) ? all.filter((v) => v !== value) : [...all, value]).forEach((v) => n.append(key, v));
  });
  const setOrDelete = (n, key, value) => (value ? n.set(key, value) : n.delete(key));
  const setSize = (v) => update((n) => setOrDelete(n, 'size', v));
  const setPrice = (lo, hi) => update((n) => { setOrDelete(n, 'minPrice', lo); setOrDelete(n, 'maxPrice', hi); });
  const setSort = (v) => update((n) => setOrDelete(n, 'sort', v === 'featured' ? '' : v));
  const clearAll = () => { setSearch(''); setParams({}, { replace: true }); };

  // Filter choices (brands, sizes, price range) load once
  useEffect(() => {
    api.get('/products/filters').then(setOptions).catch(() => {});
  }, []);

  // Search box: wait until typing pauses before changing the URL
  useEffect(() => {
    const t = setTimeout(() => { if (search.trim() !== q) update((n) => setOrDelete(n, 'q', search.trim())); }, 350);
    return () => clearTimeout(t);
  }, [search]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setSearch(q); }, [q]);

  // Load products whenever the URL filters change; ignore stale responses
  const queryString = params.toString();
  const reqId = useRef(0);
  useEffect(() => {
    const id = ++reqId.current;
    setLoading(true);
    setError('');
    api.get(`/products${queryString ? `?${queryString}` : ''}`)
      .then((d) => id === reqId.current && setData(d))
      .catch((e) => id === reqId.current && setError(e.message))
      .finally(() => id === reqId.current && setLoading(false));
  }, [queryString]);

  const activeChips = useMemo(() => {
    const chips = [];
    brands.forEach((b) => chips.push({ key: `b-${b}`, label: b, remove: () => toggle('brand', b) }));
    categories.forEach((c) => chips.push({ key: `c-${c}`, label: categoryLabel(c), remove: () => toggle('category', c) }));
    if (size) chips.push({ key: 'size', label: `UK ${size}`, remove: () => setSize('') });
    if (minPrice || maxPrice) {
      const label = minPrice && maxPrice ? `${formatPrice(minPrice)} – ${formatPrice(maxPrice)}`
        : minPrice ? `Above ${formatPrice(minPrice)}` : `Under ${formatPrice(maxPrice)}`;
      chips.push({ key: 'price', label, remove: () => setPrice('', '') });
    }
    if (q) chips.push({ key: 'q', label: `“${q}”`, remove: () => { setSearch(''); update((n) => n.delete('q')); } });
    return chips;
  }, [queryString]); // eslint-disable-line react-hooks/exhaustive-deps

  const panel = (
    <FilterPanel options={options} brands={brands} categories={categories} size={size}
                 minPrice={minPrice} maxPrice={maxPrice}
                 onToggle={toggle} onSetSize={setSize} onSetPrice={setPrice} />
  );
  const count = data?.count;

  return (
    <div>
      <section className="mb-6 overflow-hidden rounded-3xl bg-ink px-6 py-8 text-white md:px-10 md:py-12">
        <p className="text-xs font-semibold uppercase tracking-widest text-volt">Footloop</p>
        <h1 className="mt-2 text-3xl font-black italic uppercase leading-none tracking-tight md:text-6xl">
          Run it. Rock it. <span className="text-volt">Own it.</span>
        </h1>
        <p className="mt-3 max-w-md text-sm text-zinc-400 md:text-base">Nike, Adidas, Puma and New Balance, with live stock for every size from UK 6 to UK 11.</p>
      </section>

      <div className="lg:grid lg:grid-cols-[17rem_1fr] lg:gap-8">
        <aside className="hidden lg:block">
          <div className="sticky top-20 max-h-[calc(100dvh-6rem)] overflow-y-auto rounded-2xl border border-zinc-200 bg-white p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-extrabold">Filters</h2>
              {activeChips.length > 0 && <button onClick={clearAll} className="text-sm font-semibold text-zinc-600 underline">Clear all</button>}
            </div>
            {panel}
          </div>
        </aside>

        <section aria-live="polite">
          <div className="mb-3 flex gap-2">
            <div className="relative flex-1">
              <svg viewBox="0 0 24 24" className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-zinc-400" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
              <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search shoes or brands"
                     aria-label="Search shoes" className="w-full rounded-xl border border-zinc-300 bg-white py-3 pl-11 pr-4 text-base outline-none focus:border-ink focus:ring-2 focus:ring-zinc-300" />
            </div>
            <button onClick={() => setDrawer(true)} className="flex min-h-12 items-center gap-2 rounded-xl border border-zinc-300 bg-white px-4 font-bold lg:hidden">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4" /></svg>
              Filters{activeChips.length > 0 && <span className="rounded-full bg-ink px-2 text-xs text-white">{activeChips.length}</span>}
            </button>
          </div>

          <div className="mb-4 flex items-center justify-between gap-3">
            <p className="text-sm text-zinc-600">{count == null ? 'Loading…' : `${count} ${count === 1 ? 'shoe' : 'shoes'}`}</p>
            <label className="flex items-center gap-2 text-sm">
              <span className="text-zinc-600">Sort</span>
              <select value={sort} onChange={(e) => setSort(e.target.value)}
                      className="rounded-lg border border-zinc-300 bg-white px-3 py-2 font-semibold outline-none focus:border-ink">
                {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
            </label>
          </div>

          {activeChips.length > 0 && (
            <div className="mb-4 flex flex-wrap items-center gap-2">
              {activeChips.map((c) => (
                <button key={c.key} onClick={c.remove} className="flex min-h-9 items-center gap-1.5 rounded-full bg-zinc-200 px-3 text-sm font-semibold hover:bg-zinc-300" aria-label={`Remove filter ${c.label}`}>
                  {c.label}<span aria-hidden="true">×</span>
                </button>
              ))}
              <button onClick={clearAll} className="text-sm font-semibold text-zinc-600 underline">Clear all</button>
            </div>
          )}

          {error ? (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center" role="alert">
              <p className="font-semibold text-red-700">{error}</p>
              <button onClick={() => setParams(new URLSearchParams(params), { replace: true })} className="mt-3 rounded-xl bg-ink px-5 py-2.5 font-bold text-white">Try again</button>
            </div>
          ) : !data ? (
            <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <ProductCardSkeleton key={i} />)}</div>
          ) : data.products.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-10 text-center">
              <p className="text-xl font-extrabold">No shoes match those filters</p>
              <p className="mt-1 text-zinc-600">Try a different size or widen the price range.</p>
              <button onClick={clearAll} className="mt-4 rounded-xl bg-ink px-5 py-2.5 font-bold text-white">Clear all filters</button>
            </div>
          ) : (
            <div className={`grid grid-cols-2 gap-3 transition-opacity sm:gap-4 xl:grid-cols-3 ${loading ? 'opacity-60' : ''}`}>
              {data.products.map((p) => <ProductCard key={p.id} product={p} selectedSize={size} />)}
            </div>
          )}
        </section>
      </div>

      <FilterDrawer open={drawer} onClose={() => setDrawer(false)} onClear={clearAll} resultCount={count}>{panel}</FilterDrawer>
    </div>
  );
}
