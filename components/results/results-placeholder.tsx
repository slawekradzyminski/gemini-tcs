'use client';

import { useMemo, useState, useId } from 'react';
import type { TestCaseCard } from '@/lib/models/client';
import { cn } from '@/lib/utils/cn';
import { buildCsvPayload } from '@/lib/utils/csv';

type ResultsPlaceholderProps = {
  isGenerating: boolean;
  cards: TestCaseCard[];
  statusMessage?: string | null;
  livePreview?: string;
  error?: string | null;
  summary?: string | null;
  objectives?: string[];
};

const PRIORITY_OPTIONS: Array<TestCaseCard['priority']> = ['P0', 'P1', 'P2'];
const RISK_OPTIONS: Array<TestCaseCard['risk']> = ['Low', 'Medium', 'High'];

const containsGapMarker = (value?: string | null) =>
  typeof value === 'string' && value.toLowerCase().includes('not documented');

export function ResultsPlaceholder({
  isGenerating,
  cards,
  statusMessage,
  livePreview,
  error,
  summary,
  objectives = [],
}: ResultsPlaceholderProps) {
  const [priorityFilter, setPriorityFilter] = useState<'all' | TestCaseCard['priority']>('all');
  const [riskFilter, setRiskFilter] = useState<'all' | TestCaseCard['risk']>('all');
  const [previewPreference, setPreviewPreference] = useState<'expanded' | 'collapsed' | null>(null);
  const [clipboardStatus, setClipboardStatus] = useState<'idle' | 'copied' | 'error'>('idle');

  const filteredCards = useMemo(() => {
    return cards.filter((card) => {
      const priorityMatch = priorityFilter === 'all' || card.priority === priorityFilter;
      const riskMatch = riskFilter === 'all' || card.risk === riskFilter;
      return priorityMatch && riskMatch;
    });
  }, [cards, priorityFilter, riskFilter]);

  const previewExpanded = useMemo(() => {
    if (isGenerating) {
      return true;
    }
    if (cards.length > 0) {
      if (previewPreference) {
        return previewPreference === 'expanded';
      }
      return false;
    }
    if (previewPreference === 'collapsed') {
      return false;
    }
    if (previewPreference === 'expanded') {
      return true;
    }
    return true;
  }, [isGenerating, previewPreference, cards.length]);

  const hasKnowledgeGaps = containsGapMarker(summary) || cards.some((card) => {
    if (containsGapMarker(card.expected) || containsGapMarker(card.title)) {
      return true;
    }
    return card.steps.some((step) => containsGapMarker(step));
  });
  const showEmpty = cards.length === 0;
  const hasPlan = Boolean(summary) || objectives.length > 0;
  const showEmptyState = showEmpty && !hasPlan;

  const handleExport = (format: 'json' | 'csv') => {
    if (!filteredCards.length) return;
    const fileName = format === 'json' ? 'test-cases.json' : 'test-cases.csv';
    const contents =
      format === 'json' ? JSON.stringify(filteredCards, null, 2) : buildCsvPayload(filteredCards);
    const blob = new Blob([contents], {
      type: format === 'json' ? 'application/json' : 'text/csv;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = fileName;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  };

  const handleCopyJira = async () => {
    if (!filteredCards.length || typeof navigator === 'undefined' || !navigator.clipboard) return;
    const payload = filteredCards
      .map(
        (card, index) =>
          `${index + 1}. ${card.title}\nPriority: ${card.priority} · Risk: ${card.risk}\nSteps:\n- ${card.steps.join(
            '\n- '
          )}\nExpected: ${card.expected}\nCitations: ${(card.citations ?? []).join(', ') || 'N/A'}`
      )
      .join('\n\n');
    try {
      await navigator.clipboard.writeText(payload);
      setClipboardStatus('copied');
      setTimeout(() => setClipboardStatus('idle'), 2000);
    } catch {
      setClipboardStatus('error');
      setTimeout(() => setClipboardStatus('idle'), 2000);
    }
  };

  return (
    <section className="rounded-2xl border border-white/10 bg-slate-900/60 p-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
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

      {statusMessage && <p className="mt-4 text-xs text-slate-400">{statusMessage}</p>}
      {error && <p className="mt-4 text-sm text-rose-300">{error}</p>}

      {hasPlan && (
        <div className="mt-6 space-y-4 rounded-2xl border border-white/5 bg-slate-950/60 p-5">
          {summary && (
            <div>
              <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-300">
                Feature summary
              </h3>
              <p className="mt-2 text-sm text-slate-100">{summary}</p>
            </div>
          )}
          {objectives.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-300">
                Test objectives
              </h3>
              <ol className="mt-2 space-y-1 text-sm text-slate-100">
                {objectives.map((objective, index) => (
                  <li key={`${objective}-${index}`} className="flex gap-2">
                    <span className="font-semibold text-emerald-300">{index + 1}.</span>
                    <span className="flex-1">{objective}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      )}

      {hasKnowledgeGaps && (
        <div
          className={cn(
            'rounded-xl border border-amber-400/40 bg-amber-500/10 p-4 text-xs text-amber-100',
            hasPlan ? 'mt-4' : 'mt-6'
          )}
        >
          Some responses flag missing context with “Not documented…” markers. Review your prompt or docs
          to supply the missing details before acting on these tests.
        </div>
      )}

      {!showEmpty && (
        <div className="mt-6 flex flex-wrap gap-4">
          <FilterSelect
            label="Priority filter"
            value={priorityFilter}
            onChange={(value) => setPriorityFilter(value as typeof priorityFilter)}
            options={['all', ...PRIORITY_OPTIONS]}
          />
          <FilterSelect
            label="Risk filter"
            value={riskFilter}
            onChange={(value) => setRiskFilter(value as typeof riskFilter)}
            options={['all', ...RISK_OPTIONS]}
          />
          <div className="ml-auto flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleExport('csv')}
              disabled={!filteredCards.length}
              className="rounded-full border border-white/10 px-3 py-1 text-xs font-semibold text-slate-200 transition hover:border-emerald-300/50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Export CSV
            </button>
            <button
              type="button"
              onClick={() => handleExport('json')}
              disabled={!filteredCards.length}
              className="rounded-full border border-white/10 px-3 py-1 text-xs font-semibold text-slate-200 transition hover:border-emerald-300/50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Export JSON
            </button>
            <button
              type="button"
              onClick={handleCopyJira}
              disabled={!filteredCards.length}
              className="rounded-full border border-emerald-400/50 px-3 py-1 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-400/10 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {clipboardStatus === 'copied'
                ? 'Copied!'
                : clipboardStatus === 'error'
                  ? 'Copy failed'
                  : 'Copy for Jira'}
            </button>
          </div>
        </div>
      )}

      {showEmptyState && (
        <div className="mt-8 rounded-xl border border-dashed border-white/10 p-6 text-center text-sm text-slate-400">
          Upload docs + provide a prompt to preview streaming responses from Gemini.
        </div>
      )}

      {livePreview && previewExpanded && (
        <div className="mt-6 space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Live preview (raw Gemini output)</span>
            {!isGenerating && cards.length > 0 && (
              <button
                type="button"
                className="text-emerald-300 hover:text-emerald-200"
                onClick={() => setPreviewPreference('collapsed')}
              >
                Hide preview
              </button>
            )}
          </div>
          <pre className="max-h-60 overflow-y-auto rounded-xl border border-white/5 bg-slate-950/70 p-4 text-xs text-slate-300">
            {livePreview}
          </pre>
        </div>
      )}

      {livePreview && !previewExpanded && (
        <div className="mt-6 rounded-xl border border-white/10 bg-slate-950/60 p-4 text-xs text-slate-300">
          <div className="flex items-center justify-between">
            <p>Live preview hidden once cards streamed in.</p>
            <button
              type="button"
              className="text-emerald-300 hover:text-emerald-100"
              onClick={() => setPreviewPreference('expanded')}
            >
              Show preview
            </button>
          </div>
        </div>
      )}

      {!showEmpty && (
        <div className="mt-6 space-y-4">
          {filteredCards.length === 0 && (
            <div className="rounded-xl border border-dashed border-white/10 p-4 text-center text-xs text-slate-400">
              No cards match the current filters.
            </div>
          )}
          {filteredCards.map((card) => (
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
                <p className="text-slate-100">{stripCitationParentheses(card.expected)}</p>
              </div>
              <div className="mt-4 text-xs text-slate-400">
                {card.citations && card.citations.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {card.citations.map((citation, index) => (
                      <span
                        key={`${card.id}-citation-${index}-${citation}`}
                        className="rounded-full border border-emerald-400/40 px-2 py-0.5 text-[11px] text-emerald-200"
                      >
                        {citation}
                      </span>
                    ))}
                  </div>
                ) : (
                  <span className="text-slate-500">No citations returned.</span>
                )}
              </div>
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

const Tag = ({ label, tone }: TagProps) => {
  return (
    <span
      className={cn(
        'rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wide',
        tone === 'priority' ? 'bg-sky-500/10 text-sky-200' : 'bg-amber-500/10 text-amber-200'
      )}
    >
      {label}
    </span>
  );
}

type FilterSelectProps = {
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
};

const FilterSelect = ({ label, value, options, onChange }: FilterSelectProps) => {
  const selectId = useId();
  return (
    <label htmlFor={selectId} className="flex flex-col text-xs font-semibold text-slate-400">
      {label}
      <select
        id={selectId}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-1 rounded-xl border border-white/10 bg-slate-950/60 px-3 py-1 text-sm text-white"
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {option === 'all' ? 'All' : option}
          </option>
        ))}
      </select>
    </label>
  );
}

const stripCitationParentheses = (value: string) => {
  if (!value) {
    return value;
  }
  return value.replace(/\s*\([^)]*\)\s*$/g, '').trim();
};
