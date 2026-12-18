import { useEffect, useState } from 'react';
import Field from '../Field.jsx';
import { Spinner } from '../Spinner.jsx';
import { api } from '../../lib/api.js';
import { categoryLabel } from '../../lib/format.js';

const SIZES = [6, 7, 8, 9, 10, 11];
const CATEGORIES = ['running', 'casual', 'basketball'];
const EMPTY = { brand: '', name: '', price: '', category: 'running', imageUrl: '', description: '', features: '' };
const box = 'block w-full rounded-xl border bg-white px-4 py-3 text-base outline-none transition focus:ring-2';
const ok = 'border-zinc-300 focus:border-ink focus:ring-zinc-300';
const bad = 'border-red-500 focus:ring-red-200';

function validate(f) {
  const e = {};
  if (f.brand.trim().length < 2) e.brand = 'Enter a brand (2+ characters).';
  if (f.name.trim().length < 2) e.name = 'Enter the shoe name.';
  if (!/^\d+$/.test(f.price) || Number(f.price) < 1) e.price = 'Whole rupees only, for example 7999.';
  const url = f.imageUrl.trim();
  if (url && !/^(https?:\/\/|\/(?!\/))\S+$/.test(url)) e.imageUrl = 'Use a full https:// link or a path like /shoes/name.svg.';
  if (f.description.length > 1000) e.description = 'Max 1000 characters.';
  const lines = f.features.split('\n').map((l) => l.trim()).filter(Boolean);
  if (lines.length > 6 || lines.some((l) => l.length > 150)) e.features = 'Up to 6 lines, each under 150 characters.';
  return e;
}

// Create (product = null) or edit a shoe. On create you can also set the starting stock per size.
export default function ProductFormModal({ product, brands, onClose, onSaved }) {
  const editing = Boolean(product);
  const [form, setForm] = useState(editing ? {
    brand: product.brand, name: product.name, price: String(product.price), category: product.category,
    imageUrl: product.imageUrl, description: product.description, features: product.features,
  } : EMPTY);
  const [stock, setStock] = useState(() => Object.fromEntries(SIZES.map((s) => [s, '0'])));
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => e.key === 'Escape' && !saving && onClose();
    window.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', onKey); };
  }, [onClose, saving]);

  const onChange = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
    setErrors((er) => ({ ...er, [name]: undefined }));
  };

  async function submit(e) {
    e.preventDefault();
    const errs = validate(form);
    if (!editing && SIZES.some((s) => !/^\d{1,4}$/.test(stock[s]))) errs.stock = 'Stock must be a whole number, 0 to 9999.';
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setSaving(true); setServerError('');
    const body = {
      brand: form.brand.trim(), name: form.name.trim(), price: Number(form.price), category: form.category,
      imageUrl: form.imageUrl.trim(), description: form.description, features: form.features,
    };
    try {
      const d = editing
        ? await api.patch(`/admin/products/${product.id}`, body)
        : await api.post('/admin/products', { ...body, stock });
      onSaved(d.product, editing ? 'updated' : 'created');
    } catch (err) {
      setSaving(false);
      if (err.data?.fields) setErrors(err.data.fields);
      setServerError(err.message);
    }
  }

  const preview = form.imageUrl.trim() || '/shoes/placeholder.svg';

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center md:p-6" role="dialog" aria-modal="true" aria-label={editing ? 'Edit shoe' : 'Add shoe'}>
      <button className="absolute inset-0 bg-black/50" aria-label="Close" onClick={() => !saving && onClose()} tabIndex={-1} />
      <form onSubmit={submit} noValidate className="relative flex max-h-[94dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl md:rounded-3xl">
        <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-4">
          <h2 className="text-lg font-extrabold">{editing ? `Edit ${product.name}` : 'Add a new shoe'}</h2>
          <button type="button" onClick={onClose} disabled={saving} aria-label="Close" className="flex h-11 w-11 items-center justify-center rounded-lg hover:bg-zinc-100">
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto px-5 py-5">
          {serverError && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700" role="alert">{serverError}</p>}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Field label="Brand" name="brand" list="brand-options" autoComplete="off" value={form.brand} onChange={onChange} error={errors.brand}
                     hint="Pick an existing brand or type a new one." />
              <datalist id="brand-options">{brands.map((b) => <option key={b} value={b} />)}</datalist>
            </div>
            <Field label="Shoe name" name="name" value={form.name} onChange={onChange} error={errors.name} />
            <Field label="Price (₹)" name="price" inputMode="numeric" value={form.price} onChange={(e) => onChange({ target: { name: 'price', value: e.target.value.replace(/\D/g, '') } })} error={errors.price} />
            <div>
              <label htmlFor="category" className="mb-1.5 block text-sm font-semibold text-zinc-800">Type</label>
              <select id="category" name="category" value={form.category} onChange={onChange} className={`${box} ${ok}`}>
                {CATEGORIES.map((c) => <option key={c} value={c}>{categoryLabel(c)}</option>)}
              </select>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <Field label="Image link" name="imageUrl" placeholder="https://… or /shoes/name.svg" value={form.imageUrl} onChange={onChange} error={errors.imageUrl}
                     hint="Leave empty to use a placeholder." />
            </div>
            <img src={preview} alt="" className="mt-7 h-14 w-20 shrink-0 rounded-lg bg-zinc-100 object-cover" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} onLoad={(e) => { e.currentTarget.style.visibility = 'visible'; }} />
          </div>

          <div>
            <label htmlFor="description" className="mb-1.5 block text-sm font-semibold text-zinc-800">Description</label>
            <textarea id="description" name="description" rows={3} value={form.description} onChange={onChange} className={`${box} ${errors.description ? bad : ok}`} />
            {errors.description && <p role="alert" className="mt-1.5 text-sm text-red-600">{errors.description}</p>}
          </div>

          <div>
            <label htmlFor="features" className="mb-1.5 block text-sm font-semibold text-zinc-800">Feature points <span className="font-normal text-zinc-500">(one per line)</span></label>
            <textarea id="features" name="features" rows={3} value={form.features} onChange={onChange} className={`${box} ${errors.features ? bad : ok}`} />
            {errors.features && <p role="alert" className="mt-1.5 text-sm text-red-600">{errors.features}</p>}
          </div>

          {!editing && (
            <fieldset>
              <legend className="mb-1.5 text-sm font-semibold text-zinc-800">Starting stock per size (UK)</legend>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                {SIZES.map((s) => (
                  <label key={s} className="block text-center text-xs font-bold text-zinc-600">
                    UK {s}
                    <input inputMode="numeric" value={stock[s]} aria-label={`Stock for UK ${s}`}
                           onChange={(e) => { setStock((st) => ({ ...st, [s]: e.target.value.replace(/\D/g, '').slice(0, 4) })); setErrors((er) => ({ ...er, stock: undefined })); }}
                           className={`mt-1 block w-full rounded-xl border bg-white px-2 py-2.5 text-center text-base font-semibold outline-none focus:ring-2 ${errors.stock ? bad : ok}`} />
                  </label>
                ))}
              </div>
              {errors.stock && <p role="alert" className="mt-1.5 text-sm text-red-600">{errors.stock}</p>}
            </fieldset>
          )}
          {editing && <p className="rounded-xl bg-zinc-100 px-4 py-3 text-sm text-zinc-600">To change stock, close this form and use <strong>Edit stock</strong> on the shoe.</p>}
        </div>

        <div className="flex gap-3 border-t border-zinc-200 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <button type="button" onClick={onClose} disabled={saving} className="min-h-12 flex-1 rounded-xl border border-zinc-300 font-bold hover:bg-zinc-100">Cancel</button>
          <button type="submit" disabled={saving} className="flex min-h-12 flex-[2] items-center justify-center gap-2 rounded-xl bg-ink font-bold text-white hover:bg-zinc-800 disabled:opacity-60">
            {saving ? <><Spinner /> Saving…</> : editing ? 'Save changes' : 'Add shoe'}
          </button>
        </div>
      </form>
    </div>
  );
}
