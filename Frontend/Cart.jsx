import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Spinner } from '../components/Spinner.jsx';
import { useCart } from '../context/CartContext.jsx';
import { formatPrice } from '../lib/format.js';

function IssueNote({ item, onFix, busy }) {
  if (!item.issue) return null;
  if (item.issue === 'low_stock') {
    return (
      <p className="mt-2 flex flex-wrap items-center gap-2 text-sm font-semibold text-amber-700" role="alert">
        Only {item.stock} left in UK {item.size}.
        <button onClick={onFix} disabled={busy} className="rounded-lg bg-amber-100 px-3 py-1 font-bold text-amber-900 hover:bg-amber-200">
          Reduce to {item.stock}
        </button>
      </p>
    );
  }
  return (
    <p className="mt-2 text-sm font-semibold text-red-600" role="alert">
      {item.issue === 'sold_out' ? `Sold out in UK ${item.size}.` : 'No longer available.'} Remove it to continue.
    </p>
  );
}

function Line({ item, busy, onQty, onRemove }) {
  const stepper = 'flex h-11 w-11 items-center justify-center text-xl font-bold hover:bg-zinc-100 disabled:opacity-30 disabled:hover:bg-transparent';
  return (
    <li className={`flex gap-3 rounded-2xl border bg-white p-3 sm:gap-4 sm:p-4 ${item.issue ? 'border-red-300' : 'border-zinc-200'} ${busy ? 'opacity-60' : ''}`}>
      <Link to={`/product/${item.productId}`} className="h-24 w-28 shrink-0 overflow-hidden rounded-xl bg-zinc-100 sm:h-28 sm:w-36">
        <img src={item.imageUrl} alt="" className="h-full w-full object-cover" />
      </Link>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wider text-zinc-500">{item.brand}</p>
            <Link to={`/product/${item.productId}`} className="line-clamp-2 font-bold leading-snug hover:underline">{item.name}</Link>
            <p className="mt-0.5 text-sm text-zinc-600">UK {item.size} · {formatPrice(item.price)}</p>
          </div>
          <p className="shrink-0 font-extrabold">{formatPrice(item.lineTotal)}</p>
        </div>

        <IssueNote item={item} busy={busy} onFix={() => onQty(item.stock)} />

        <div className="mt-auto flex items-center justify-between pt-3">
          <div className="flex items-center overflow-hidden rounded-xl border border-zinc-300" role="group" aria-label={`Quantity for ${item.name}, UK ${item.size}`}>
            <button className={stepper} disabled={busy || item.quantity <= 1} onClick={() => onQty(item.quantity - 1)} aria-label="Decrease quantity">−</button>
            <span className="w-8 text-center font-bold" aria-live="polite">{item.quantity}</span>
            <button className={stepper} disabled={busy || !!item.issue || item.quantity >= item.maxQty} onClick={() => onQty(item.quantity + 1)} aria-label="Increase quantity">+</button>
          </div>
          <button onClick={onRemove} disabled={busy} className="min-h-11 px-2 text-sm font-semibold text-zinc-600 underline hover:text-red-600">Remove</button>
        </div>
      </div>
    </li>
  );
}

export default function Cart() {
  const { cart, ready, setQuantity, remove } = useCart();
  const navigate = useNavigate();
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');

  async function run(id, fn) {
    setBusyId(id); setError('');
    try { await fn(); } catch (e) { setError(e.message); } finally { setBusyId(null); }
  }

  if (!ready) return <div className="flex justify-center py-24 text-zinc-500" role="status" aria-label="Loading"><Spinner className="h-8 w-8" /></div>;

  if (cart.items.length === 0) {
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <p className="text-6xl" aria-hidden="true">🛒</p>
        <h1 className="mt-3 text-2xl font-extrabold">Your cart is empty</h1>
        <p className="mt-2 text-zinc-600">Find a pair you love and pick your size.</p>
        <Link to="/" className="mt-6 inline-block rounded-xl bg-ink px-6 py-3 font-bold text-white">Start shopping</Link>
      </div>
    );
  }

  return (
    <div className="pb-28 lg:pb-0">
      <h1 className="mb-4 text-2xl font-black tracking-tight md:text-3xl">
        Your cart <span className="text-lg font-semibold text-zinc-500">({cart.itemCount} {cart.itemCount === 1 ? 'item' : 'items'})</span>
      </h1>
      {error && <p className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700" role="alert">{error}</p>}

      <div className="lg:grid lg:grid-cols-[1fr_22rem] lg:items-start lg:gap-8">
        <ul className="space-y-3">
          {cart.items.map((item) => (
            <Line key={item.id} item={item} busy={busyId === item.id}
                  onQty={(q) => run(item.id, () => setQuantity(item.id, q))}
                  onRemove={() => run(item.id, () => remove(item.id))} />
          ))}
        </ul>

        <aside className="mt-6 rounded-2xl border border-zinc-200 bg-white p-5 lg:sticky lg:top-20 lg:mt-0">
          <h2 className="text-lg font-extrabold">Order summary</h2>
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between"><dt className="text-zinc-600">Subtotal</dt><dd className="font-semibold">{formatPrice(cart.subtotal)}</dd></div>
            <div className="flex justify-between"><dt className="text-zinc-600">Delivery</dt><dd className="font-semibold text-green-700">Free</dd></div>
            <div className="flex justify-between border-t border-zinc-200 pt-3 text-base"><dt className="font-extrabold">Total</dt><dd className="font-extrabold">{formatPrice(cart.subtotal)}</dd></div>
          </dl>
          <p className="mt-3 text-xs text-zinc-500">Have a coupon? You can apply it at checkout.</p>
          {!cart.canCheckout && <p className="mt-3 text-sm font-semibold text-red-600">Fix the highlighted items to continue.</p>}
          <button onClick={() => navigate('/checkout')} disabled={!cart.canCheckout}
                  className="mt-4 hidden min-h-14 w-full rounded-xl bg-ink px-6 text-lg font-extrabold text-white hover:bg-zinc-800 disabled:opacity-50 lg:block">
            Checkout
          </button>
          <Link to="/" className="mt-3 block text-center text-sm font-semibold text-zinc-600 underline">Continue shopping</Link>
        </aside>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-zinc-200 bg-white/95 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-6xl items-center gap-3">
          <div className="shrink-0">
            <p className="text-xs text-zinc-500">Total</p>
            <p className="text-lg font-extrabold leading-none">{formatPrice(cart.subtotal)}</p>
          </div>
          <button onClick={() => navigate('/checkout')} disabled={!cart.canCheckout} className="min-h-12 flex-1 rounded-xl bg-ink px-4 font-extrabold text-white disabled:opacity-50">
            Checkout
          </button>
        </div>
      </div>
    </div>
  );
}
