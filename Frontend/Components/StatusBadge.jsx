const STYLES = {
  paid: 'bg-green-100 text-green-800',
  shipped: 'bg-blue-100 text-blue-800',
  delivered: 'bg-zinc-200 text-zinc-800',
  cancelled: 'bg-red-100 text-red-800',
};

export default function StatusBadge({ status }) {
  return (
    <span className={`rounded-full px-2.5 py-1 text-xs font-bold uppercase tracking-wide ${STYLES[status] || 'bg-zinc-100 text-zinc-700'}`}>
      {status === 'paid' ? 'Paid' : status}
    </span>
  );
}
