import { useEffect } from 'react';

// Bottom sheet for phones. Locks page scroll while open, closes on Escape or backdrop tap.
export default function FilterDrawer({ open, onClose, onClear, resultCount, children }) {
  useEffect(() => {
    if (!open) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', onKey); };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Filters">
      <button className="absolute inset-0 bg-black/50" aria-label="Close filters" onClick={onClose} />
      <div className="absolute inset-x-0 bottom-0 flex max-h-[88dvh] flex-col rounded-t-3xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-4">
          <h2 className="text-lg font-extrabold">Filters</h2>
          <div className="flex items-center gap-1">
            <button onClick={onClear} className="min-h-11 rounded-lg px-3 text-sm font-semibold text-zinc-600 underline">Clear all</button>
            <button onClick={onClose} aria-label="Close" className="flex h-11 w-11 items-center justify-center rounded-lg hover:bg-zinc-100">
              <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
            </button>
          </div>
        </div>
        <div className="overflow-y-auto px-5 py-5">{children}</div>
        <div className="border-t border-zinc-200 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <button onClick={onClose} className="min-h-12 w-full rounded-xl bg-ink font-bold text-white">
            {resultCount == null ? 'Show results' : `Show ${resultCount} ${resultCount === 1 ? 'shoe' : 'shoes'}`}
          </button>
        </div>
      </div>
    </div>
  );
}
