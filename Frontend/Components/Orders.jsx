import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import StatusBadge from '../components/StatusBadge.jsx';
import { Spinner } from '../components/Spinner.jsx';
import { api } from '../lib/api.js';
import { formatDateTime, formatPrice } from '../lib/format.js';

export default function Orders() {
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api.get('/orders').then((d) => active && setOrders(d.orders)).catch((e) => active && setError(e.message));
    return () => { active = false; };
  }, []);

  if (error) return <p className="rounded-2xl bg-red-50 p-6 text-center font-semibold text-red-700" role="alert">{error}</p>;
  if (!orders) return <div className="flex justify-center py-24 text-zinc-500" role="status" aria-label="Loading"><Spinner className="h-8 w-8" /></div>;

  if (orders.length === 0) {
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <p className="text-6xl" aria-hidden="true">📦</p>
        <h1 className="mt-3 text-2xl font-extrabold">No orders yet</h1>
        <p className="mt-2 text-zinc-600">When you place an order, it will show up here.</p>
        <Link to="/" className="mt-6 inline-block rounded-xl bg-ink px-6 py-3 font-bold text-white">Start shopping</Link>
      </div>
    );
  }

  return (
    <div>
      <h1 className="mb-4 text-2xl font-black tracking-tight md:text-3xl">Your orders</h1>
      <ul className="space-y-3">
        {orders.map((o) => (
          <li key={o.id}>
            <Link to={`/orders/${o.id}`} className="block rounded-2xl border border-zinc-200 bg-white p-4 transition hover:shadow-md sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-extrabold">Order #{o.id}</p>
                  <p className="text-sm text-zinc-600">{formatDateTime(o.createdAt)}</p>
                </div>
                <StatusBadge status={o.status} />
              </div>

              <div className="mt-3 flex items-center gap-2 overflow-hidden">
                {o.items.slice(0, 4).map((it, idx) => (
                  <img key={idx} src={it.imageUrl} alt={`${it.name}, UK ${it.size}`} className="h-14 w-16 shrink-0 rounded-lg bg-zinc-100 object-cover" />
                ))}
                {o.items.length > 4 && <span className="text-sm font-semibold text-zinc-600">+{o.items.length - 4} more</span>}
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-zinc-100 pt-3 text-sm">
                <span className="text-zinc-600">{o.itemCount} {o.itemCount === 1 ? 'item' : 'items'}</span>
                <span className="font-extrabold">{formatPrice(o.total)}</span>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
