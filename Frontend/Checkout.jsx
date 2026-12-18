import { useRef, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import Field from '../components/Field.jsx';
import { Spinner } from '../components/Spinner.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { api } from '../lib/api.js';
import { formatPrice } from '../lib/format.js';

const REASON = {
  sold_out: 'is sold out',
  unavailable: 'is no longer available',
  low_stock: 'has less stock than you chose',
};

function validate(f) {
  const e = {};
  const phone = f.phone.replace(/[\s-]/g, '').replace(/^\+91/, '');
  if (f.name.trim().length < 2) e.name = 'Enter the name for delivery.';
  if (!/^[6-9]\d{9}$/.test(phone)) e.phone = 'Enter a valid 10-digit mobile number.';
  if (f.address.trim().length < 5) e.address = 'Enter your full address.';
  if (f.city.trim().length < 2) e.city = 'Enter your city.';
  if (!/^[1-9]\d{5}$/.test(f.pincode.trim())) e.pincode = 'Enter a valid 6-digit pincode.';
  return e;
}

export default function Checkout() {
  const { user } = useAuth();
  const { cart, ready, refresh, reset } = useCart();
  const navigate = useNavigate();
  const placed = useRef(false); // stops the "cart is empty" redirect firing right after a successful order

  const [form, setForm] = useState({ name: user?.name || '', phone: '', address: '', city: '', pincode: '' });
  const [errors, setErrors] = useState({});
  const [couponInput, setCouponInput] = useState('');
  const [coupon, setCoupon] = useState(null);        // { code, discount, total } once applied
  const [couponError, setCouponError] = useState('');
  const [couponBusy, setCouponBusy] = useState(false);
  const [paying, setPaying] = useState(false);
  const [problem, setProblem] = useState(null);      // { message, items? }

  if (!ready) return <div className="flex justify-center py-24 text-zinc-500" role="status" aria-label="Loading"><Spinner className="h-8 w-8" /></div>;
  if (cart.items.length === 0 && !placed.current) return <Navigate to="/cart" replace />;

  const discount = coupon ? coupon.discount : 0;
  const total = cart.subtotal - discount;

  function onChange(e) {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
    setErrors((er) => ({ ...er, [name]: undefined }));
  }

  async function applyCoupon(e) {
    e.preventDefault();
    if (!couponInput.trim()) { setCouponError('Enter a coupon code.'); return; }
    setCouponBusy(true); setCouponError('');
    try {
      const d = await api.post('/coupons/validate', { code: couponInput });
      setCoupon(d.coupon);
    } catch (err) {
      setCoupon(null);
      setCouponError(err.message);
    } finally { setCouponBusy(false); }
  }

  async function pay() {
    const errs = validate(form);
    setErrors(errs);
    if (Object.keys(errs).length) {
      setProblem({ message: 'Please fix the highlighted delivery details.' });
      document.getElementById('delivery')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }

    setProblem(null);
    setPaying(true);
    try {
      await new Promise((r) => setTimeout(r, 1400)); // demo: pretend the payment gateway is working
      const d = await api.post('/orders', { shipping: form, couponCode: coupon?.code });
      placed.current = true;
      navigate(`/orders/${d.order.id}`, { replace: true, state: { placed: true } });
      reset();
    } catch (err) {
      setPaying(false);
      const data = err.data || {};
      if (data.code === 'STOCK') {
        setProblem({ message: err.message, items: data.items });
        refresh().catch(() => {});
      } else if (data.code === 'COUPON_INVALID') {
        setCoupon(null); setCouponError(err.message);
        setProblem({ message: 'Your coupon could not be applied, so the order was not placed. Check the code and try again.' });
      } else if (data.code === 'VALIDATION') {
        setErrors(data.fields || {});
        setProblem({ message: err.message });
      } else if (data.code === 'EMPTY_CART') {
        placed.current = false;
        navigate('/cart', { replace: true });
      } else {
        setProblem({ message: err.message });
      }
    }
  }

  return (
    <div>
      <h1 className="mb-4 text-2xl font-black tracking-tight md:text-3xl">Checkout</h1>

      {problem && (
        <div className="mb-4 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800" role="alert">
          <p className="font-semibold">{problem.message}</p>
          {problem.items && (
            <>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                {problem.items.map((i) => (
                  <li key={i.cartItemId}>
                    {i.name} (UK {i.size}) {REASON[i.reason] || 'is unavailable'}{i.reason === 'low_stock' ? `: only ${i.available} left` : ''}.
                  </li>
                ))}
              </ul>
              <Link to="/cart" className="mt-3 inline-block rounded-xl bg-ink px-4 py-2 font-bold text-white">Update my cart</Link>
            </>
          )}
        </div>
      )}

      <div className="lg:grid lg:grid-cols-[1fr_24rem] lg:items-start lg:gap-8">
        <section id="delivery" className="scroll-mt-20 rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6">
          <h2 className="text-lg font-extrabold">Delivery details</h2>
          <form onSubmit={(e) => { e.preventDefault(); pay(); }} noValidate className="mt-4 space-y-4">
            <Field label="Full name" name="name" autoComplete="name" value={form.name} onChange={onChange} error={errors.name} />
            <Field label="Mobile number" name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="10-digit number"
                   value={form.phone} onChange={onChange} error={errors.phone} />
            <Field label="Address" name="address" autoComplete="street-address" placeholder="House no., street, area"
                   value={form.address} onChange={onChange} error={errors.address} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="City" name="city" autoComplete="address-level2" value={form.city} onChange={onChange} error={errors.city} />
              <Field label="Pincode" name="pincode" inputMode="numeric" autoComplete="postal-code" maxLength={6}
                     value={form.pincode} onChange={onChange} error={errors.pincode} />
            </div>
            <button type="submit" className="sr-only">Place order</button>
          </form>

          <div className="mt-6 rounded-xl bg-zinc-100 p-4 text-sm text-zinc-700">
            <p className="font-bold">Payment (demo)</p>
            <p className="mt-1">This is a practice store. No card or UPI details are collected and no money is charged. When you place the order, a test payment reference is created for you.</p>
          </div>
        </section>

        <aside className="mt-6 rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6 lg:sticky lg:top-20 lg:mt-0">
          <h2 className="text-lg font-extrabold">Order summary</h2>
          <ul className="mt-4 divide-y divide-zinc-100">
            {cart.items.map((i) => (
              <li key={i.id} className="flex items-center gap-3 py-3 first:pt-0">
                <img src={i.imageUrl} alt="" className="h-14 w-16 shrink-0 rounded-lg bg-zinc-100 object-cover" />
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-1 text-sm font-bold">{i.name}</p>
                  <p className="text-xs text-zinc-600">UK {i.size} · Qty {i.quantity}</p>
                </div>
                <p className="text-sm font-bold">{formatPrice(i.lineTotal)}</p>
              </li>
            ))}
          </ul>

          <form onSubmit={applyCoupon} className="mt-4 border-t border-zinc-200 pt-4">
            <label htmlFor="coupon" className="mb-1.5 block text-sm font-semibold">Coupon code</label>
            {coupon ? (
              <div className="flex items-center justify-between rounded-xl bg-green-50 px-4 py-3 text-sm text-green-800">
                <span><strong>{coupon.code}</strong> applied: you save {formatPrice(coupon.discount)}</span>
                <button type="button" onClick={() => { setCoupon(null); setCouponInput(''); }} className="font-bold underline">Remove</button>
              </div>
            ) : (
              <div className="flex gap-2">
                <input id="coupon" value={couponInput} onChange={(e) => { setCouponInput(e.target.value.toUpperCase()); setCouponError(''); }}
                       placeholder="e.g. FIRST10" autoCapitalize="characters" autoComplete="off"
                       className="min-w-0 flex-1 rounded-xl border border-zinc-300 px-4 py-3 text-base uppercase outline-none focus:border-ink focus:ring-2 focus:ring-zinc-300" />
                <button type="submit" disabled={couponBusy} className="min-h-12 rounded-xl border-2 border-ink px-4 font-bold hover:bg-zinc-100 disabled:opacity-60">
                  {couponBusy ? '…' : 'Apply'}
                </button>
              </div>
            )}
            {couponError && <p role="alert" className="mt-1.5 text-sm text-red-600">{couponError}</p>}
            {!coupon && !couponError && <p className="mt-1.5 text-xs text-zinc-500">Try FIRST10 for 10% off orders of ₹1,999 or more.</p>}
          </form>

          <dl className="mt-4 space-y-2 border-t border-zinc-200 pt-4 text-sm">
            <div className="flex justify-between"><dt className="text-zinc-600">Subtotal</dt><dd className="font-semibold">{formatPrice(cart.subtotal)}</dd></div>
            {coupon && <div className="flex justify-between text-green-700"><dt>Discount ({coupon.code})</dt><dd className="font-semibold">−{formatPrice(discount)}</dd></div>}
            <div className="flex justify-between"><dt className="text-zinc-600">Delivery</dt><dd className="font-semibold text-green-700">Free</dd></div>
            <div className="flex justify-between border-t border-zinc-200 pt-3 text-lg"><dt className="font-extrabold">Total</dt><dd className="font-extrabold">{formatPrice(total)}</dd></div>
          </dl>

          <button onClick={pay} disabled={paying || !cart.canCheckout}
                  className="mt-5 flex min-h-14 w-full items-center justify-center gap-2 rounded-xl bg-ink px-6 text-lg font-extrabold text-white transition hover:bg-zinc-800 disabled:opacity-60">
            {paying ? <><Spinner /> Processing payment…</> : `Pay ${formatPrice(total)} (demo)`}
          </button>
          {!cart.canCheckout && <p className="mt-2 text-center text-sm font-semibold text-red-600">Some items need your attention. <Link to="/cart" className="underline">Open cart</Link></p>}
          <Link to="/cart" className="mt-3 block text-center text-sm font-semibold text-zinc-600 underline">Back to cart</Link>
        </aside>
      </div>
    </div>
  );
}
