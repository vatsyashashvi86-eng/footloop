import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import StatusBadge from '../components/StatusBadge.jsx';
import { Spinner } from '../components/Spinner.jsx';
import { api } from '../lib/api.js';
import { formatDateTime, formatPrice } from '../lib/format.js';

export default function OrderDetail() {
  const { id } = useParams();
  const location = useLocation();
  const justPlaced = Boolean(location.state?.placed);

  const [order, setOrder] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    setOrder(null); setError(null);
    api.get(`/orders/${id}`).then((d) => active && setOrder(d.order)).catch((e) => active && setError(e));
    return () => { active = false; };
  }, [id]);

  if (error) {
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <p className="text-6xl font-black italic text-zinc-300">{error.status === 404 ? '404' : '!'}</p>
        <h1 className="mt-2 text-2xl font-extrabold">{error.status === 404 ? 'Order not found' : 'Could not load this order'}</h1>
        <p className="mt-2 text-zinc-600">{error.status === 404 ? "We couldn't find that order on your account." : error.message}</p>
        <Link to="/orders" className="mt-6 inline-block rounded-xl bg-ink px-6 py-3 font-bold text-white">Your orders</Link>
      </div>
    );
  }
  if (!order) return <div className="flex justify-center py-24 text-zinc-500" role="status" aria-label="Loading"><Spinner className="h-8 w-8" /></div>;

  const s = order.shipping;
  return (
    <div className="mx-auto max-w-3xl">
      {justPlaced && (
        <div className="mb-6 rounded-2xl bg-ink p-6 text-white" role="status">
          <p className="text-sm font-semibold uppercase tracking-widest text-volt">Order placed</p>
          <h1 className="mt-1 text-2xl font-black italic uppercase tracking-tight md:text-3xl">Thank you, it's on the way!</h1>
          <p className="mt-2 text-sm text-zinc-400">Your demo payment reference is <span className="font-bold text-white">{order.paymentRef}</span>.</p>
        </div>
      )}

      <Link to="/orders" className="mb-3 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-zinc-700 hover:text-ink"><span aria-hidden="true">←</span> All orders</Link>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          {!justPlaced && <h1 className="text-2xl font-black tracking-tight">Order #{order.id}</h1>}
          {justPlaced && <p className="text-2xl font-black tracking-tight">Order #{order.id}</p>}
          <p className="text-sm text-zinc-600">Placed {formatDateTime(order.createdAt)}</p>
        </div>
        <StatusBadge status={order.status} />
      </div>

      <ul className="mt-5 divide-y divide-zinc-100 rounded-2xl border border-zinc-200 bg-white">
        {order.items.map((i) => (
          <li key={i.id} className="flex items-center gap-3 p-3 sm:gap-4 sm:p-4">
            <Link to={`/product/${i.productId}`} className="h-16 w-20 shrink-0 overflow-hidden rounded-lg bg-zinc-100">
              <img src={i.imageUrl} alt="" className="h-full w-full object-cover" />
            </Link>
            <div className="min-w-0 flex-1">
              <Link to={`/product/${i.productId}`} className="line-clamp-2 font-bold leading-snug hover:underline">{i.name}</Link>
              <p className="text-sm text-zinc-600">UK {i.size} · Qty {i.quantity} · {formatPrice(i.unitPrice)} each</p>
            </div>
            <p className="font-extrabold">{formatPrice(i.lineTotal)}</p>
          </li>
        ))}
      </ul>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <section className="rounded-2xl border border-zinc-200 bg-white p-5">
          <h2 className="font-extrabold">Delivery address</h2>
          <address className="mt-2 text-sm not-italic leading-relaxed text-zinc-700">
            {s.name}<br />{s.address}<br />{s.city} {s.pincode}<br />Mobile: {s.phone}
          </address>
        </section>

        <section className="rounded-2xl border border-zinc-200 bg-white p-5">
          <h2 className="font-extrabold">Payment summary</h2>
          <dl className="mt-2 space-y-1.5 text-sm">
            <div className="flex justify-between"><dt className="text-zinc-600">Subtotal</dt><dd className="font-semibold">{formatPrice(order.subtotal)}</dd></div>
            {order.discountAmt > 0 && (
              <div className="flex justify-between text-green-700"><dt>Discount{order.couponCode ? ` (${order.couponCode})` : ''}</dt><dd className="font-semibold">−{formatPrice(order.discountAmt)}</dd></div>
            )}
            <div className="flex justify-between"><dt className="text-zinc-600">Delivery</dt><dd className="font-semibold text-green-700">Free</dd></div>
            <div className="flex justify-between border-t border-zinc-200 pt-2 text-base"><dt className="font-extrabold">Total paid</dt><dd className="font-extrabold">{formatPrice(order.total)}</dd></div>
          </dl>
          <p className="mt-3 text-xs text-zinc-500">Demo payment ref: {order.paymentRef}</p>
        </section>
      </div>
    </div>
  );
}
