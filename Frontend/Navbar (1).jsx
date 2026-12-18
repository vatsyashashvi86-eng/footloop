import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import Logo from './Logo.jsx';

export default function Navbar() {
  const { user, isAdmin, logout } = useAuth();
  const { itemCount: count } = useCart();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const links = [
    { to: '/', label: 'Shop', end: true },
    { to: '/cart', label: 'Cart' },
    { to: '/orders', label: 'Orders' },
    ...(isAdmin ? [{ to: '/admin', label: 'Admin' }] : []),
  ];

  async function handleLogout() {
    setOpen(false);
    await logout();
    navigate('/login', { replace: true });
  }

  const linkClass = ({ isActive }) =>
    `block rounded-lg px-3 py-2 text-base font-semibold md:text-sm ${
      isActive ? 'bg-ink text-white' : 'text-zinc-700 hover:bg-zinc-100'
    }`;

  return (
    <header className="sticky top-0 z-20 border-b border-zinc-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
        <Logo />

        <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
          {links.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end} className={linkClass}>{l.label}{l.to === '/cart' && count > 0 && <span className="ml-1.5 rounded-full bg-volt px-1.5 py-0.5 text-xs font-extrabold text-ink" aria-label={`${count} items`}>{count}</span>}</NavLink>
          ))}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          {user ? (
            <>
              <span className="text-sm text-zinc-600">Hi, {user.name.split(' ')[0]}</span>
              <button onClick={handleLogout} className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm font-semibold hover:bg-zinc-100">
                Log out
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="text-sm font-semibold text-zinc-700 hover:text-ink">Log in</Link>
              <Link to="/signup" className="rounded-lg bg-ink px-3 py-1.5 text-sm font-semibold text-white hover:bg-zinc-800">Sign up</Link>
            </>
          )}
        </div>

        <Link to="/cart" aria-label={`Cart, ${count} items`} className="relative ml-auto mr-1 flex h-11 w-11 items-center justify-center rounded-lg hover:bg-zinc-100 md:hidden">
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 6h15l-1.5 9h-12z" /><path d="M6 6L5 3H2" /><circle cx="9" cy="20" r="1.2" /><circle cx="18" cy="20" r="1.2" /></svg>
          {count > 0 && <span className="absolute right-0.5 top-0.5 min-w-5 rounded-full bg-ink px-1 text-center text-xs font-extrabold leading-5 text-volt">{count}</span>}
        </Link>
        <button
          className="flex h-11 w-11 items-center justify-center rounded-lg hover:bg-zinc-100 md:hidden"
          onClick={() => setOpen((o) => !o)}
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
        >
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
          </svg>
        </button>
      </div>

      {open && (
        <div className="border-t border-zinc-200 bg-white px-4 pb-4 pt-2 md:hidden">
          <nav className="space-y-1" aria-label="Mobile">
            {links.map((l) => (
              <NavLink key={l.to} to={l.to} end={l.end} className={linkClass} onClick={() => setOpen(false)}>{l.label}{l.to === '/cart' && count > 0 && <span className="ml-1.5 rounded-full bg-volt px-1.5 py-0.5 text-xs font-extrabold text-ink" aria-label={`${count} items`}>{count}</span>}</NavLink>
            ))}
          </nav>
          <div className="mt-3 border-t border-zinc-100 pt-3">
            {user ? (
              <button onClick={handleLogout} className="w-full rounded-xl border border-zinc-300 py-3 font-semibold">
                Log out ({user.name.split(' ')[0]})
              </button>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Link to="/login" onClick={() => setOpen(false)} className="rounded-xl border border-zinc-300 py-3 text-center font-semibold">Log in</Link>
                <Link to="/signup" onClick={() => setOpen(false)} className="rounded-xl bg-ink py-3 text-center font-semibold text-white">Sign up</Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
