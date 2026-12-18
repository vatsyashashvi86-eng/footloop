import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Spinner } from '../components/Spinner.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { api } from '../lib/api.js';
import { LOW_STOCK_AT, categoryLabel, formatPrice } from '../lib/format.js';

export default function ProductDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const { add } = useCart();
  const [adding, setAdding] = useState(false);

  const [product, setProduct] = useState(null);
  const [error, setError] = useState(null);      // { status, message }
  const [size, setSize] = useState(null);        // selected UK size (number)
  const [notice, setNotice] = useState('');
  const [sizeError, setSizeError] = useState(false);

  useEffect(() => {
    let active = true;
    setProduct(null); setError(null); setSize(null); setNotice(''); setSizeError(false);
    api.get(`/products/${id}`)
      .then((d) => active && setProduct(d.product))
      .catch((e) => active && setError({ status: e.status, message: e.message }));
    window.scrollTo(0, 0);
    return () => { active = false; };
  }, [id]);

  const goBack = () => (location.key !== 'default' ? navigate(-1) : navigate('/'));

  if (error) {
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <p className="text-6xl font-black italic text-zinc-300">{error.status === 404 ? '404' : '!'}</p>
        <h1 className="mt-2 text-2xl font-extrabold">{error.status === 404 ? 'Shoe not found' : 'Could not load this shoe'}</h1>
        <p className="mt-2 text-zinc-600">{error.status === 404 ? 'It may have been removed.' : error.message}</p>
        <Link to="/" className="mt-6 inline-block rounded-xl bg-ink px-6 py-3 font-bold text-white">Back to the shop</Link>
      </div>
    );
  }

  if (!product) {
    return <div className="flex justify-center py-24 text-zinc-500" role="status" aria-label="Loading"><Spinner className="h-8 w-8" /></div>;
  }

  const selected = product.sizes.find((s) => s.size === size);
  const anyStock = product.sizes.some((s) => s.stock > 0);
  const features = (product.features || '').split('\n').map((f) => f.trim()).filter(Boolean);

  async function addToCart() {
    if (!selected) { setSizeError(true); return; }
    if (!user) { navigate('/login', { state: { from: location } }); return; }
    setAdding(true); setNotice('');
    try {
      await add(selected.id, 1);
      setNotice({ type: 'ok', text: `Added ${product.name} (UK ${selected.size}) to your cart.` });
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setAdding(false);
    }
  }

  const stockNote = !selected ? null
    : selected.stock <= LOW_STOCK_AT ? { text: `Hurry, only ${selected.stock} left in UK ${selected.size}`, cls: 'text-amber-700' }
    : { text: `In stock in UK ${selected.size}`, cls: 'text-green-700' };

  return (
    <div className="pb-28 lg:pb-0">
      <nav className="mb-4 flex items-center gap-2 text-sm" aria-label="Breadcrumb">
        <button onClick={goBack} className="flex min-h-11 items-center gap-1 font-semibold text-zinc-700 hover:text-ink">
          <span aria-hidden="true">←</span> Back
        </button>
        <span className="text-zinc-300">/</span>
        <span className="text-zinc-500">{product.brand}</span>
      </nav>

      <div className="grid gap-6 lg:grid-cols-2 lg:gap-12">
        <div className="overflow-hidden rounded-3xl bg-zinc-100 lg:sticky lg:top-20 lg:self-start">
          <img src={product.image_url} alt={`${product.brand} ${product.name}`} className="aspect-[10/7] w-full object-cover" />
        </div>

        <div>
          <p className="text-sm font-bold uppercase tracking-wider text-zinc-500">{product.brand} · {categoryLabel(product.category)}</p>
          <h1 className="mt-1 text-3xl font-black tracking-tight md:text-4xl">{product.name}</h1>
          <p className="mt-2 text-3xl font-extrabold">{formatPrice(product.price)}</p>
          <p className="mt-0.5 text-xs text-zinc-500">Inclusive of all taxes</p>

          <div className="mt-6">
            <div className="mb-3 flex items-baseline justify-between">
              <h2 className="font-extrabold">Select size <span className="font-medium text-zinc-500">(UK)</span></h2>
              {stockNote && <p className={`text-sm font-semibold ${stockNote.cls}`} role="status">{stockNote.text}</p>}
            </div>

            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6 lg:grid-cols-3 xl:grid-cols-6" role="radiogroup" aria-label="UK shoe size">
              {product.sizes.map((s) => {
                const out = s.stock === 0;
                const active = s.size === size;
                return (
                  <button
                    key={s.size}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    aria-label={out ? `UK ${s.size}, sold out` : `UK ${s.size}`}
                    disabled={out}
                    onClick={() => { setSize(s.size); setSizeError(false); setNotice(''); }}
                    className={`relative flex min-h-14 flex-col items-center justify-center rounded-xl border-2 text-lg font-extrabold transition ${
                      out ? 'cursor-not-allowed border-zinc-200 bg-zinc-100 text-zinc-400'
                      : active ? 'border-ink bg-ink text-white'
                      : 'border-zinc-300 bg-white hover:border-ink'
                    }`}
                  >
                    <span className={out ? 'line-through' : ''}>{s.size}</span>
                    {out && <span className="text-[10px] font-bold uppercase">Sold out</span>}
                    {!out && s.stock <= LOW_STOCK_AT && <span className={`text-[10px] font-bold ${active ? 'text-volt' : 'text-amber-700'}`}>{s.stock} left</span>}
                  </button>
                );
              })}
            </div>
            {sizeError && <p role="alert" className="mt-2 text-sm font-semibold text-red-600">Please choose a size first.</p>}
            {!anyStock && <p className="mt-3 rounded-xl bg-zinc-100 p-3 text-sm font-semibold">This shoe is sold out in every size right now.</p>}
          </div>

          {/* Desktop button (mobile uses the sticky bar below) */}
          <button onClick={addToCart} disabled={!anyStock || adding}
                  className="mt-6 hidden min-h-14 w-full rounded-xl bg-ink px-6 text-lg font-extrabold text-white transition hover:bg-zinc-800 disabled:opacity-50 lg:block">
            {adding ? 'Adding…' : user ? 'Add to cart' : 'Log in to add to cart'}
          </button>
          {notice && (
            <div role="status" className={`fixed inset-x-3 bottom-24 z-40 flex items-center justify-between gap-3 rounded-xl px-4 py-3 text-sm font-semibold shadow-lg lg:static lg:mt-3 lg:shadow-none ${notice.type === 'error' ? 'bg-red-50 text-red-700' : 'bg-green-50 text-green-800'}`}>
              <span>{notice.text}</span>
              {notice.type === 'ok' && <Link to="/cart" className="shrink-0 font-bold underline">View cart</Link>}
            </div>
          )}

          <section className="mt-8 border-t border-zinc-200 pt-6">
            <h2 className="font-extrabold">About this shoe</h2>
            <p className="mt-2 leading-relaxed text-zinc-700">{product.description}</p>
            {features.length > 0 && (
              <ul className="mt-4 space-y-2">
                {features.map((f) => (
                  <li key={f} className="flex gap-3">
                    <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-volt ring-2 ring-ink" aria-hidden="true" />
                    <span className="text-zinc-800">{f}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      {/* Sticky buy bar for phones */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-zinc-200 bg-white/95 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-6xl items-center gap-3">
          <div className="shrink-0">
            <p className="text-xs text-zinc-500">{selected ? `UK ${selected.size}` : 'No size'}</p>
            <p className="text-lg font-extrabold leading-none">{formatPrice(product.price)}</p>
          </div>
          <button onClick={addToCart} disabled={!anyStock || adding} className="min-h-12 flex-1 rounded-xl bg-ink px-4 font-extrabold text-white disabled:opacity-50">
            {adding ? 'Adding…' : !selected ? 'Select a size' : user ? 'Add to cart' : 'Log in to add'}
          </button>
        </div>
      </div>
    </div>
  );
}
