import Logo from './Logo.jsx';

// Shared frame for login/signup. Mobile: slim dark header above the form.
// Tablet/desktop: split screen with a brand panel on the left.
export default function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="grid min-h-dvh md:grid-cols-2">
      <aside className="flex flex-col justify-between bg-ink px-6 pb-8 pt-8 text-white md:p-12">
        <Logo dark className="text-3xl" />
        <div className="mt-6 md:mt-0">
          <p className="text-3xl font-black italic uppercase leading-none tracking-tight md:text-6xl">
            Find your <span className="text-volt">fit.</span>
          </p>
          <p className="mt-3 max-w-sm text-sm text-zinc-400 md:text-base">
            Sneakers and sports shoes from top brands, with live stock for every size from UK 6 to UK 11.
          </p>
        </div>
        <p className="hidden text-xs text-zinc-500 md:block">© Footloop</p>
      </aside>

      <main className="flex items-start justify-center px-5 py-8 md:items-center md:py-12">
        <div className="w-full max-w-md">
          <h1 className="text-2xl font-extrabold tracking-tight">{title}</h1>
          {subtitle && <p className="mt-1 text-zinc-600">{subtitle}</p>}
          <div className="mt-6">{children}</div>
          {footer && <p className="mt-6 text-center text-sm text-zinc-600">{footer}</p>}
        </div>
      </main>
    </div>
  );
}
