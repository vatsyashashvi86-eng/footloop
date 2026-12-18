import { useEffect, useState } from 'react';
import { categoryLabel, formatPrice } from '../lib/format.js';

const PRESETS = [
  { label: 'Under ₹5,000', min: '', max: '5000' },
  { label: '₹5,000 – ₹10,000', min: '5000', max: '10000' },
  { label: 'Above ₹10,000', min: '10000', max: '' },
];

function Section({ title, children }) {
  return (
    <fieldset className="border-b border-zinc-200 py-5 first:pt-0 last:border-0">
      <legend className="mb-3 text-sm font-extrabold uppercase tracking-wide">{title}</legend>
      {children}
    </fieldset>
  );
}

function PriceRange({ min, max, bounds, onApply }) {
  const [lo, setLo] = useState(min);
  const [hi, setHi] = useState(max);
  useEffect(() => { setLo(min); setHi(max); }, [min, max]);

  const invalid = lo !== '' && hi !== '' && Number(lo) > Number(hi);
  const apply = () => !invalid && onApply(lo, hi);
  const onKey = (e) => e.key === 'Enter' && apply();
  const box = 'w-full rounded-xl border border-zinc-300 bg-white px-3 py-2.5 text-base outline-none focus:border-ink focus:ring-2 focus:ring-zinc-300';

  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-2">
        {PRESETS.map((p) => {
          const active = p.min === min && p.max === max;
          return (
            <button
              key={p.label}
              type="button"
              aria-pressed={active}
              onClick={() => onApply(p.min, p.max)}
              className={`rounded-full border px-3 py-1.5 text-sm font-semibold transition ${
                active ? 'border-ink bg-ink text-white' : 'border-zinc-300 bg-white hover:border-ink'
              }`}
            >
              {p.label}
            </button>
          );
        })}
      </div>
      <div className="flex items-center gap-2">
        <input aria-label="Minimum price" inputMode="numeric" placeholder={bounds ? String(bounds.min) : 'Min'}
               value={lo} onChange={(e) => setLo(e.target.value.replace(/\D/g, ''))} onBlur={apply} onKeyDown={onKey} className={box} />
        <span className="text-zinc-400">to</span>
        <input aria-label="Maximum price" inputMode="numeric" placeholder={bounds ? String(bounds.max) : 'Max'}
               value={hi} onChange={(e) => setHi(e.target.value.replace(/\D/g, ''))} onBlur={apply} onKeyDown={onKey} className={box} />
      </div>
      {invalid ? (
        <p role="alert" className="mt-2 text-sm text-red-600">Minimum can't be higher than maximum.</p>
      ) : bounds ? (
        <p className="mt-2 text-xs text-zinc-500">Our shoes range from {formatPrice(bounds.min)} to {formatPrice(bounds.max)}.</p>
      ) : null}
    </div>
  );
}

// The filter controls. Used in the desktop sidebar AND in the mobile bottom sheet.
export default function FilterPanel({ options, brands, categories, size, minPrice, maxPrice, onToggle, onSetSize, onSetPrice }) {
  return (
    <div>
      <Section title="Brand">
        <div className="space-y-1">
          {(options?.brands || []).map((b) => (
            <label key={b} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-1 hover:bg-zinc-100">
              <input type="checkbox" checked={brands.includes(b)} onChange={() => onToggle('brand', b)}
                     className="h-5 w-5 rounded border-zinc-400 accent-black" />
              <span className="font-medium">{b}</span>
            </label>
          ))}
        </div>
      </Section>

      <Section title="Size (UK)">
        <div className="grid grid-cols-3 gap-2">
          {(options?.sizes || []).map((s) => {
            const active = String(s) === String(size);
            return (
              <button
                key={s}
                type="button"
                aria-pressed={active}
                onClick={() => onSetSize(active ? '' : String(s))}
                className={`min-h-11 rounded-xl border text-base font-bold transition ${
                  active ? 'border-ink bg-ink text-white' : 'border-zinc-300 bg-white hover:border-ink'
                }`}
              >
                {s}
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-xs text-zinc-500">Shows only shoes that are in stock in your size.</p>
      </Section>

      <Section title="Price">
        <PriceRange min={minPrice} max={maxPrice} bounds={options && { min: options.priceMin, max: options.priceMax }} onApply={onSetPrice} />
      </Section>

      <Section title="Type">
        <div className="flex flex-wrap gap-2">
          {(options?.categories || []).map((c) => {
            const active = categories.includes(c);
            return (
              <button
                key={c}
                type="button"
                aria-pressed={active}
                onClick={() => onToggle('category', c)}
                className={`rounded-full border px-4 py-2 text-sm font-semibold transition ${
                  active ? 'border-ink bg-ink text-white' : 'border-zinc-300 bg-white hover:border-ink'
                }`}
              >
                {categoryLabel(c)}
              </button>
            );
          })}
        </div>
      </Section>
    </div>
  );
}
