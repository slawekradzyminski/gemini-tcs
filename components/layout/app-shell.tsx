import type { ReactNode } from 'react';

type AppShellProps = {
  children: ReactNode;
};

export function AppShell({ children }: AppShellProps) {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 antialiased">
      <header className="border-b border-white/10 bg-slate-950/60 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5">
          <div>
            <p className="text-xs uppercase tracking-[0.35em] text-emerald-300">
              Gemini Test Case Generator
            </p>
            <h1 className="text-xl font-semibold text-white">Grounded Test Planning</h1>
          </div>
          <p className="text-sm text-slate-400">
            Phase 2 · Client Experience
          </p>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-10">{children}</main>
    </div>
  );
}
