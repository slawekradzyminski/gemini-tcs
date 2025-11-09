import type { ReactNode } from 'react';
import Link from 'next/link';

type AppShellProps = {
  children: ReactNode;
};

export function AppShell({ children }: AppShellProps) {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 antialiased">
      <header className="border-b border-white/10 bg-slate-950/60 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5">
        <Link
          href="/"
          className="rounded-xl border border-transparent px-3 py-2 transition hover:border-white/10 focus-visible:border-white/30 focus-visible:outline-none"
        >
          <p className="text-xs uppercase tracking-[0.35em] text-emerald-300">
            Gemini Test Case Generator
          </p>
          <h1 className="text-xl font-semibold text-white">Grounded Test Planning</h1>
        </Link>
          <Link
            href="/docs"
            className="rounded-full border border-white/15 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-emerald-200 transition hover:border-emerald-400 hover:text-white"
          >
            View documentation
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-10">{children}</main>
    </div>
  );
}
