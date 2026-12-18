import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import AdminOrders from '../components/admin/AdminOrders.jsx';
import AdminProducts from '../components/admin/AdminProducts.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../lib/api.js';
import { formatPrice } from '../lib/format.js';

const TABS = [{ id: 'shoes', label: 'Shoes & stock' }, { id: 'orders', label: 'Orders' }];

function Stat({ label, value, note, alert }) {
  return (
    <div className={`rounded-2xl border p-4 ${alert ? 'border-amber-300 bg-amber-50' : 'border-zinc-200 bg-white'}`}>
      <p className="text-xs font-bold uppercase tracking-wide text-zinc-500">{label}</p>
      <p className="mt-1 text-2xl font-black tracking-tight">{value}</p>
      {note && <p className="mt-0.5 text-xs text-zinc-600">{note}</p>}
    </div>
  );
}

export default function Admin() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const tab = TABS.some((t) => t.id === params.get('tab')) ? params.get('tab') : 'shoes';
  const [stats, setStats] = useState(null);

  const refreshStats = useCallback(() => {
    api.get('/admin/stats').then((d) => setStats(d.stats)).catch(() => {});
  }, []);
  useEffect(refreshStats, [refreshStats]);

  return (
    <div>
      <div className="mb-5">
        <p className="text-sm font-semibold uppercase tracking-widest text-zinc-500">Admin</p>
        <h1 className="text-2xl font-black tracking-tight md:text-3xl">Footloop dashboard</h1>
        <p className="text-sm text-zinc-600">Signed in as {user.name}</p>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Revenue" value={stats ? formatPrice(stats.revenue) : '…'} note="Excludes cancelled orders" />
        <Stat label="Orders" value={stats ? stats.orders : '…'} note={stats ? `${stats.toShip} waiting to ship` : ''} alert={stats?.toShip > 0} />
        <Stat label="Shoes" value={stats ? stats.activeProducts : '…'} note={stats ? `${stats.inactiveProducts} hidden` : ''} />
        <Stat label="Stock alerts" value={stats ? stats.lowStockSizes + stats.soldOutSizes : '…'}
              note={stats ? `${stats.soldOutSizes} sold out, ${stats.lowStockSizes} low (3 or fewer)` : ''} alert={stats?.lowStockSizes + stats?.soldOutSizes > 0} />
      </div>

      <div className="mb-5 flex gap-1 rounded-xl bg-zinc-200 p-1" role="tablist" aria-label="Admin sections">
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setParams({ tab: t.id }, { replace: true })}
                  className={`min-h-11 flex-1 rounded-lg px-4 text-sm font-bold transition ${tab === t.id ? 'bg-white shadow' : 'text-zinc-600 hover:text-ink'}`}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'shoes' ? <AdminProducts onChange={refreshStats} /> : <AdminOrders onChange={refreshStats} />}
    </div>
  );
}
