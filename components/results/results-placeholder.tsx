'use client';

import type { TestCaseCard } from '@/lib/models/client';
import { cn } from '@/lib/utils/cn';

type ResultsPlaceholderProps = {
  isGenerating: boolean;
  cards: TestCaseCard[];
  statusMessage?: string | null;
  livePreview?: string;
  error?: string | null;
};

export function ResultsPlaceholder({
  isGenerating,
  cards,
  statusMessage,
  livePreview,
  error,
}: ResultsPlaceholderProps) {
  const showEmpty = cards.length === 0;

  return (
    <section className="rounded-2xl border border-white/10 bg-slate-900/60 p-6">
      <div className="flex items-end justify-between">
        <div>
          <h2 className="text-lg font-semibold text-white">Results</h2>
          <p className="text-sm text-slate-400">
            Schema-validated cards stream here with source citations.
          </p>
        </div>
        {isGenerating && (
          <span className="animate-pulse text-xs font-semibold uppercase tracking-wide text-emerald-300">
            Generating…
          </span>
        )}
      </div>

      {statusMessage && (
        <p className="mt-4 text-xs text-slate-400">{statusMessage}</p>
      )}

      {error && <p className="mt-4 text-sm text-rose-300">{error}</p>}

      {showEmpty && (
        <div className="mt-8 rounded-xl border border-dashed border-white/10 p-6 text-center text-sm text-slate-400">
          Upload docs + provide a prompt to preview streaming responses from Gemini.
        </div>
      )}

      {livePreview && (
        <pre className="mt-6 max-h-60 overflow-y-auto rounded-xl border border-white/5 bg-slate-950/70 p-4 text-xs text-slate-300">
          {livePreview}
        </pre>
      )}

      {!showEmpty && (
        <div className="mt-6 space-y-4">
          {cards.map((card) => (
            <article
              key={card.id}
              className="rounded-2xl border border-white/10 bg-slate-950/70 p-4"
            >
              <header className="flex flex-wrap items-center gap-3">
                <h3 className="flex-1 text-base font-semibold text-white">{card.title}</h3>
                <Tag label={card.priority} tone="priority" />
                <Tag label={card.risk} tone="risk" />
              </header>
              <div className="mt-4 space-y-2 text-sm text-slate-200">
                <p className="font-semibold text-slate-300">Steps</p>
                <ol className="list-decimal space-y-1 pl-4">
                  {card.steps.map((step, index) => (
                    <li key={index}>{step}</li>
                  ))}
                </ol>
              </div>
              <div className="mt-4 text-sm text-slate-200">
                <p className="font-semibold text-slate-300">Expected</p>
                <p className="text-slate-100">{card.expected}</p>
              </div>
              {card.citations && card.citations.length > 0 && (
                <div className="mt-4 text-xs text-slate-400">
                  Citations: {card.citations.join(', ')}
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

type TagProps = {
  label: string;
  tone: 'priority' | 'risk';
};

function Tag({ label, tone }: TagProps) {
  return (
    <span
      className={cn(
        'rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wide',
        tone === 'priority'
          ? 'bg-sky-500/10 text-sky-200'
          : 'bg-amber-500/10 text-amber-200'
      )}
    >
      {label}
    </span>
  );
}
