import { useCallback, useEffect, useRef, useState } from 'react';
import { Spinner } from '../Spinner.jsx';
import StatusBadge from '../StatusBadge.jsx';
import { api } from '../../lib/api.js';
import { formatDateTime, formatPrice } from '../../lib/format.js';

const FILTERS = ['all', 'paid', 'shipped', 'delivered', 'cancelled'];
const ACTION = {
  shipped: { label: 'Mark as shipped', cls: 'bg-ink text-white hover:bg-zinc-800' },
  delivered: { label: 'Mark as delivered', cls: 'bg-green-700 text-white hover:bg-green-800' },
  cancelled: { label: 'Cancel order', cls: 'border border-red-300 text-red-700 hover:bg-red-50' },
};
const GRID = 'md:grid md:grid-cols-[4rem_1.4fr_1fr_6rem_8rem_8.5rem] md:items-center md:gap-3';

function Detail({ order }) {
  const s = order.shipping;
  return (
    <div className="mt-3 grid gap-4 border-t border-zinc-100 pt-3 text-sm sm:grid-cols-2">
      <div>
        <p className="font-bold">Items</p>
        <ul className="mt-1 space-y-1 text-zinc-700">
          {order.items.map((i, idx) => <li key={idx}>{i.quantity} × {i.name} (UK {i.size}) · {formatPrice(i.unitPrice)} each</li>)}
        </ul>
        <p className="mt-2 text-zinc-600">
          Subtotal {formatPrice(order.subtotal)}
          {order.discountAmt > 0 && <> · Discount −{formatPrice(order.discountAmt)}{order.couponCode ? ` (${order.couponCode})` : ''}</>}
        </p>
      </div>
      <div>
        <p className="font-bold">Deliver to</p>
        <address className="mt-1 not-italic leading-relaxed text-zinc-700">{s.name}<br />{s.address}<br />{s.city} {s.pincode}<br />Mobile: {s.phone}</address>
        <p className="mt-2 text-xs text-zinc-500">Payment ref {order.paymentRef}</p>
      </div>
    </div>
  );
}

export default function AdminOrders({ onChange }) {
  const [filter, setFilter] = useState('all');
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [confirm, setConfirm] = useState(null);       // `${orderId}:cancelled` waiting for a second tap
  const [rowError, setRowError] = useState({});       // orderId -> message
  const timer = useRef(null);

  const load = useCallback(async (f) => {
    const d = await api.get(`/admin/orders${f !== 'all' ? `?status=${f}` : ''}`);
    setOrders(d.orders);
  }, []);

  useEffect(() => {
    let active = true;
    setOrders(null); setError('');
    api.get(`/admin/orders${filter !== 'all' ? `?status=${filter}` : ''}`)
      .then((d) => active && setOrders(d.orders)).catch((e) => active && setError(e.message));
    return () => { active = false; };
  }, [filter]);
  useEffect(() => () => clearTimeout(timer.current), []);

  async function move(order, status) {
    const key = `${order.id}:${status}`;
    if (status === 'cancelled' && confirm !== key) {
      setConfirm(key); clearTimeout(timer.current);
      timer.current = setTimeout(() => setConfirm(null), 4000);
      return;
    }
    setConfirm(null); setBusyId(order.id); setRowError((r) => ({ ...r, [order.id]: '' }));
    try {
      await api.patch(`/admin/orders/${order.id}/status`, { status });
      await load(filter);   // re-read so the list (and filters) match the database
      onChange?.();
    } catch (err) {
      setRowError((r) => ({ ...r, [order.id]: err.message }));
      load(filter).catch(() => {});
    } finally { setBusyId(null); }
  }

  const controls = (o) => (
    <div className="flex flex-wrap gap-2">
      {o.nextStatuses.length === 0 && <span className="text-sm text-zinc-500">Final</span>}
      {o.nextStatuses.map((st) => {
        const asking = confirm === `${o.id}:${st}`;
        return (
          <button key={st} onClick={() => move(o, st)} disabled={busyId === o.id}
                  className={`min-h-11 rounded-xl px-3 text-sm font-bold disabled:opacity-50 ${asking ? 'bg-red-600 text-white hover:bg-red-700' : ACTION[st].cls}`}>
            {asking ? 'Tap again: cancel & restock' : ACTION[st].label}
          </button>
        );
      })}
    </div>
  );

  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Filter by status">
        {FILTERS.map((f) => (
          <button key={f} onClick={() => setFilter(f)} aria-pressed={filter === f}
                  className={`min-h-10 rounded-full border px-4 text-sm font-semibold capitalize ${filter === f ? 'border-ink bg-ink text-white' : 'border-zinc-300 bg-white hover:border-ink'}`}>
            {f}
          </button>
        ))}
      </div>

      {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700" role="alert">{error}</p>}
      {!orders && !error && <div className="flex justify-center py-16 text-zinc-500" role="status" aria-label="Loading"><Spinner className="h-8 w-8" /></div>}
      {orders && orders.length === 0 && <p className="rounded-2xl border border-dashed border-zinc-300 bg-white p-10 text-center text-zinc-600">No {filter === 'all' ? '' : `${filter} `}orders.</p>}

      {orders && orders.length > 0 && (
        <>
          <div className={`mb-2 hidden px-4 text-xs font-bold uppercase tracking-wide text-zinc-500 ${GRID}`} aria-hidden="true">
            <span>Order</span><span>Customer</span><span>Placed</span><span>Total</span><span>Status</span><span>Items</span>
          </div>
          <ul className="space-y-3">
            {orders.map((o) => (
              <li key={o.id} className="rounded-2xl border border-zinc-200 bg-white p-4">
                <div className={GRID}>
                  <p className="font-extrabold">#{o.id}</p>
                  <div className="mt-1 min-w-0 md:mt-0">
                    <p className="truncate font-semibold">{o.customer.name}</p>
                    <p className="truncate text-sm text-zinc-600">{o.customer.email}</p>
                  </div>
                  <p className="text-sm text-zinc-600">{formatDateTime(o.createdAt)}</p>
                  <p className="mt-1 font-extrabold md:mt-0">{formatPrice(o.total)}</p>
                  <div className="mt-2 md:mt-0"><StatusBadge status={o.status} /></div>
                  <button onClick={() => setOpen(open === o.id ? null : o.id)} aria-expanded={open === o.id}
                          className="mt-2 min-h-11 text-left text-sm font-semibold underline md:mt-0">
                    {o.itemCount} {o.itemCount === 1 ? 'item' : 'items'} {open === o.id ? '▲' : '▼'}
                  </button>
                </div>

                {open === o.id && <Detail order={o} />}
                <div className="mt-3 border-t border-zinc-100 pt-3">{controls(o)}</div>
                {rowError[o.id] && <p role="alert" className="mt-2 text-sm font-semibold text-red-600">{rowError[o.id]}</p>}
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-zinc-500">Cancelling is only possible before shipping, and returns the pairs to stock.</p>
        </>
      )}
    </div>
  );
}
