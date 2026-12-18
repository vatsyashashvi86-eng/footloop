import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Spinner } from '../Spinner.jsx';
import ProductFormModal from './ProductFormModal.jsx';
import { api } from '../../lib/api.js';
import { categoryLabel, formatPrice } from '../../lib/format.js';

const LOW = 3;

function StockEditor({ product, onSaved, onClose, onStale }) {
  const initial = () => Object.fromEntries(product.sizes.map((s) => [s.size, String(s.stock)]));
  const signature = product.sizes.map((s) => s.stock).join('-');
  const [draft, setDraft] = useState(initial);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  // If the numbers changed underneath us (a sale, or a refresh after a conflict), show the fresh ones.
  useEffect(() => { setDraft(initial()); }, [signature]); // eslint-disable-line react-hooks/exhaustive-deps

  const changed = product.sizes.filter((s) => draft[s.size] !== String(s.stock));
  const invalid = product.sizes.some((s) => !/^\d{1,4}$/.test(draft[s.size]));

  async function save() {
    setSaving(true); setError('');
    try {
      const d = await api.put(`/admin/products/${product.id}/stock`, {
        sizes: changed.map((s) => ({ size: s.size, stock: Number(draft[s.size]), expected: s.stock })),
      });
      onSaved(d.product);
    } catch (err) {
      setError(err.message);
      if (err.data?.code === 'STOCK_CHANGED') onStale();
    } finally { setSaving(false); }
  }

  return (
    <div className="mt-4 rounded-xl bg-zinc-50 p-4">
      <p className="mb-3 text-sm font-bold">Stock per size (UK)</p>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        {product.sizes.map((s) => {
          const dirty = draft[s.size] !== String(s.stock);
          return (
            <label key={s.size} className="block text-center text-xs font-bold text-zinc-600">
              UK {s.size}
              <input inputMode="numeric" value={draft[s.size] ?? ''} aria-label={`Stock for UK ${s.size}`}
                     onChange={(e) => setDraft((d) => ({ ...d, [s.size]: e.target.value.replace(/\D/g, '').slice(0, 4) }))}
                     className={`mt-1 block w-full rounded-xl border bg-white px-2 py-2.5 text-center text-base font-semibold outline-none focus:ring-2 focus:ring-zinc-300 ${dirty ? 'border-ink' : 'border-zinc-300'}`} />
              <span className="mt-0.5 block font-medium text-zinc-400">now {s.stock}</span>
            </label>
          );
        })}
      </div>
      {error && <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{error}</p>}
      <div className="mt-3 flex gap-2">
        <button onClick={save} disabled={saving || invalid || changed.length === 0} className="flex min-h-11 items-center gap-2 rounded-xl bg-ink px-5 font-bold text-white disabled:opacity-50">
          {saving ? <><Spinner /> Saving…</> : changed.length ? `Save ${changed.length} ${changed.length === 1 ? 'change' : 'changes'}` : 'No changes'}
        </button>
        <button onClick={onClose} disabled={saving} className="min-h-11 rounded-xl border border-zinc-300 px-4 font-bold hover:bg-zinc-100">Close</button>
      </div>
    </div>
  );
}

function StockChips({ sizes }) {
  return (
    <ul className="mt-2 flex flex-wrap gap-1" aria-label="Stock per UK size">
      {sizes.map((s) => (
        <li key={s.size} title={`UK ${s.size}: ${s.stock} in stock`}
            className={`rounded-md px-1.5 py-0.5 text-[11px] font-bold ${
              s.stock === 0 ? 'bg-red-100 text-red-700' : s.stock <= LOW ? 'bg-amber-100 text-amber-800' : 'bg-zinc-100 text-zinc-700'}`}>
          {s.size}: {s.stock}
        </li>
      ))}
    </ul>
  );
}

export default function AdminProducts({ onChange }) {
  const [products, setProducts] = useState(null);
  const [brands, setBrands] = useState([]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [search, setSearch] = useState('');
  const [show, setShow] = useState('all');           // all | active | inactive
  const [form, setForm] = useState(undefined);       // undefined = closed, null = new, object = editing
  const [stockOpen, setStockOpen] = useState(null);
  const [confirmId, setConfirmId] = useState(null);  // shoe waiting for a second click to deactivate
  const [busyId, setBusyId] = useState(null);
  const confirmTimer = useRef(null);

  const load = useCallback(async () => {
    const [p, b] = await Promise.all([api.get('/admin/products'), api.get('/admin/brands')]);
    setProducts(p.products); setBrands(b.brands);
  }, []);
  useEffect(() => { load().catch((e) => setError(e.message)); }, [load]);
  useEffect(() => () => clearTimeout(confirmTimer.current), []);

  const replace = (p) => { setProducts((list) => list.map((x) => (x.id === p.id ? p : x))); onChange?.(); };

  const visible = useMemo(() => {
    if (!products) return [];
    const q = search.trim().toLowerCase();
    return products.filter((p) =>
      (show === 'all' || (show === 'active') === p.isActive) &&
      (!q || `${p.brand} ${p.name}`.toLowerCase().includes(q)));
  }, [products, search, show]);

  async function setActive(p, isActive) {
    setBusyId(p.id); setMessage(''); setError('');
    try {
      const d = isActive ? await api.patch(`/admin/products/${p.id}`, { isActive: true }) : await api.del(`/admin/products/${p.id}`);
      replace(d.product);
      setMessage(isActive ? `${p.name} is live in the shop again.` : `${p.name} is hidden from the shop. Past orders are unaffected.`);
    } catch (err) { setError(err.message); } finally { setBusyId(null); setConfirmId(null); }
  }

  function askDeactivate(p) {
    if (confirmId === p.id) { clearTimeout(confirmTimer.current); setActive(p, false); return; }
    setConfirmId(p.id);
    clearTimeout(confirmTimer.current);
    confirmTimer.current = setTimeout(() => setConfirmId(null), 4000);
  }

  function onSaved(p, kind) {
    setForm(undefined);
    setMessage(`${p.name} ${kind}.`);
    if (kind === 'created') { setProducts((l) => [...l, p]); onChange?.(); } else replace(p);
    api.get('/admin/brands').then((b) => setBrands(b.brands)).catch(() => {});
  }

  if (error && !products) return <p className="rounded-2xl bg-red-50 p-6 text-center font-semibold text-red-700" role="alert">{error}</p>;
  if (!products) return <div className="flex justify-center py-16 text-zinc-500" role="status" aria-label="Loading"><Spinner className="h-8 w-8" /></div>;

  const btn = 'min-h-11 rounded-xl border border-zinc-300 px-4 text-sm font-bold hover:bg-zinc-100 disabled:opacity-50';

  return (
    <div>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search shoes or brands" aria-label="Search shoes"
               className="min-w-0 flex-1 rounded-xl border border-zinc-300 bg-white px-4 py-3 text-base outline-none focus:border-ink focus:ring-2 focus:ring-zinc-300" />
        <div className="flex gap-2">
          <select value={show} onChange={(e) => setShow(e.target.value)} aria-label="Show" className="rounded-xl border border-zinc-300 bg-white px-3 font-semibold">
            <option value="all">All shoes</option><option value="active">Active</option><option value="inactive">Hidden</option>
          </select>
          <button onClick={() => setForm(null)} className="min-h-12 flex-1 rounded-xl bg-ink px-5 font-bold text-white hover:bg-zinc-800 sm:flex-none">+ Add shoe</button>
        </div>
      </div>

      {message && <p className="mb-3 rounded-xl bg-green-50 px-4 py-3 text-sm font-semibold text-green-800" role="status">{message}</p>}
      {error && <p className="mb-3 rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700" role="alert">{error}</p>}
      <p className="mb-3 text-sm text-zinc-600">{visible.length} {visible.length === 1 ? 'shoe' : 'shoes'}</p>

      {visible.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-zinc-300 bg-white p-10 text-center text-zinc-600">No shoes match.</p>
      ) : (
        <ul className="space-y-3">
          {visible.map((p) => (
            <li key={p.id} className={`rounded-2xl border bg-white p-4 ${p.isActive ? 'border-zinc-200' : 'border-dashed border-zinc-300 bg-zinc-50'}`}>
              <div className="flex gap-3 sm:gap-4">
                <img src={p.imageUrl} alt="" className={`h-20 w-24 shrink-0 rounded-xl bg-zinc-100 object-cover ${p.isActive ? '' : 'opacity-50 grayscale'}`} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <p className="text-xs font-bold uppercase tracking-wider text-zinc-500">{p.brand} · {categoryLabel(p.category)}</p>
                    {!p.isActive && <span className="rounded-full bg-zinc-800 px-2 py-0.5 text-[11px] font-bold uppercase text-white">Hidden</span>}
                  </div>
                  <p className="font-bold leading-snug">{p.name}</p>
                  <p className="text-sm text-zinc-600">{formatPrice(p.price)} · {p.totalStock} in stock</p>
                  <StockChips sizes={p.sizes} />
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                <button className={btn} onClick={() => setStockOpen(stockOpen === p.id ? null : p.id)} aria-expanded={stockOpen === p.id}>Edit stock</button>
                <button className={btn} onClick={() => setForm(p)}>Edit details</button>
                {p.isActive ? (
                  <button className={`${btn} ${confirmId === p.id ? 'border-red-600 bg-red-600 text-white hover:bg-red-700' : 'text-red-700'}`} disabled={busyId === p.id} onClick={() => askDeactivate(p)}>
                    {confirmId === p.id ? 'Tap again to hide' : 'Deactivate'}
                  </button>
                ) : (
                  <button className={btn} disabled={busyId === p.id} onClick={() => setActive(p, true)}>Reactivate</button>
                )}
              </div>

              {stockOpen === p.id && (
                <StockEditor product={p} onClose={() => setStockOpen(null)}
                             onSaved={(np) => { replace(np); setMessage(`Stock updated for ${np.name}.`); setStockOpen(null); }}
                             onStale={() => load().catch(() => {})} />
              )}
            </li>
          ))}
        </ul>
      )}

      {form !== undefined && <ProductFormModal product={form} brands={brands} onClose={() => setForm(undefined)} onSaved={onSaved} />}
    </div>
  );
}
