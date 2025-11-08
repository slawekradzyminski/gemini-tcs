'use client';

import { useMemo, useState, type FormEvent } from 'react';
import { cn } from '@/lib/utils/cn';

export type ConversationTurn = {
  id: string;
  prompt: string;
  createdAt: string;
  citations: string[];
};

type FollowUpComposerProps = {
  history: ConversationTurn[];
  disabled?: boolean;
  onSubmit: (payload: { instruction: string; citations: string[] }) => void | Promise<void>;
};

export function FollowUpComposer({ history, disabled = false, onSubmit }: FollowUpComposerProps) {
  const [draft, setDraft] = useState('');
  const [selectedCitations, setSelectedCitations] = useState<string[]>([]);

  const citationOptions = useMemo(
    () =>
      Array.from(
        new Set(history.flatMap((turn) => turn.citations ?? []).filter((citation) => citation && citation.length))
      ),
    [history]
  );

  const toggleCitation = (citation: string) => {
    setSelectedCitations((previous) =>
      previous.includes(citation) ? previous.filter((value) => value !== citation) : [...previous, citation]
    );
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (disabled) {
      return;
    }
    const trimmed = draft.trim();
    if (trimmed.length === 0) {
      return;
    }
    const maybePromise = onSubmit({ instruction: trimmed, citations: selectedCitations });
    if (maybePromise && typeof (maybePromise as Promise<unknown>).then === 'function') {
      void maybePromise;
    }
    setDraft('');
    setSelectedCitations([]);
  };

  return (
    <section className="rounded-2xl border border-white/10 bg-slate-900/40 p-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-white">Follow-up composer</h2>
          <p className="text-sm text-slate-400">
            Reference the most recent instruction and citations to ask clarifying questions.
          </p>
        </div>
        <span className="text-xs uppercase tracking-wide text-slate-400">
          {history.length} conversation turn{history.length === 1 ? '' : 's'}
        </span>
      </div>

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <div className="space-y-3 rounded-2xl border border-white/5 bg-slate-950/60 p-4">
          <p className="text-sm font-semibold text-white">Conversation history</p>
          {history.length === 0 && (
            <p className="text-sm text-slate-500">Run a generation to unlock follow-up context.</p>
          )}
          <ul className="space-y-3">
            {history.map((turn) => (
              <li key={turn.id} className="rounded-xl border border-white/5 bg-slate-900/60 p-3">
                <p className="text-sm text-slate-200 line-clamp-3">{turn.prompt}</p>
                <p className="mt-1 text-xs text-slate-500">
                  {formatTimestamp(turn.createdAt)} · {turn.citations.length} citation
                  {turn.citations.length === 1 ? '' : 's'}
                </p>
                {turn.citations.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {turn.citations.map((citation) => (
                      <span
                        key={`${turn.id}-${citation}`}
                        className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] text-emerald-200"
                      >
                        {citation}
                      </span>
                    ))}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4 rounded-2xl border border-white/5 bg-slate-950/60 p-4">
          <label className="flex flex-col gap-2 text-sm text-slate-300">
            Follow-up question
            <textarea
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              rows={4}
              placeholder="Ask Gemini to clarify a use case, cite a doc, or drill into a failure mode."
              className="w-full rounded-2xl border border-white/10 bg-slate-950/60 px-4 py-3 text-base text-white outline-none focus:ring-2 focus:ring-emerald-400/40"
            />
          </label>

          {citationOptions.length > 0 && (
            <div className="rounded-xl border border-white/5 bg-slate-900/60 p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                Cite specific documents
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {citationOptions.map((citation) => (
                  <button
                    type="button"
                    key={citation}
                    onClick={() => toggleCitation(citation)}
                    className={cn(
                      'rounded-full border px-3 py-1 text-xs transition',
                      selectedCitations.includes(citation)
                        ? 'border-emerald-300/60 bg-emerald-400/10 text-emerald-100'
                        : 'border-white/10 text-slate-400 hover:border-emerald-200/40 hover:text-emerald-50'
                    )}
                  >
                    {citation}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={disabled}
              className="rounded-2xl bg-emerald-400/90 px-4 py-2 text-sm font-semibold text-slate-900 transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {disabled ? 'Processing…' : 'Send follow-up'}
            </button>
            {selectedCitations.length > 0 && (
              <span className="text-xs text-slate-400">
                Referencing {selectedCitations.length} citation{selectedCitations.length === 1 ? '' : 's'}
              </span>
            )}
          </div>
        </form>
      </div>
    </section>
  );
}

function formatTimestamp(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return 'Just now';
  }
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}
