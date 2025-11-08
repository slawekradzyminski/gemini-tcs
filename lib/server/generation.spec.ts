import { describe, expect, it } from 'vitest';
import { buildDocumentSummary, buildPrompt, parseModelResponse } from '@/lib/server/generation';

describe('buildDocumentSummary', () => {
  it('returns numbered summary of document names', () => {
    const summary = buildDocumentSummary([
      { documentName: 'doc/one', originalName: 'spec.pdf' },
      { documentName: 'doc/two', originalName: 'api.md' },
    ]);

    expect(summary).toEqual('1. spec.pdf\n2. api.md');
  });

  it('falls back when no documents provided', () => {
    expect(buildDocumentSummary([])).toBe('No documents were provided.');
  });
});

const buildCard = (index: number) => ({
  title: `Card ${index + 1}`,
  priority: 'P0' as const,
  risk: 'High' as const,
  steps: ['a', 'b', 'c'],
  expected: `Result ${index + 1}`,
  citations: ['doc'],
});

describe('parseModelResponse', () => {
  it('parses summary, objectives, and fills missing card ids', () => {
    const raw = JSON.stringify({
      summary: 'Feature overview grounded in documents with critical user journeys and fallback paths.',
      objectives: ['Protect uptime', 'Validate negative paths', 'Guard data flows'],
      cards: Array.from({ length: 5 }, (_, index) => buildCard(index)),
    });

    const parsed = parseModelResponse(raw);

    expect(parsed.summary).toContain('Feature overview');
    expect(parsed.objectives).toEqual([
      'Protect uptime',
      'Validate negative paths',
      'Guard data flows',
    ]);
    expect(parsed.cards).toHaveLength(5);
    expect(parsed.cards[0].id).toMatch(/^card-/);
  });

  it('coerces JSON even when wrapped in prose', () => {
    const raw = `Here you go -> {"summary":"Scoped summary reference that cites release risks and user flows.","objectives":["Keep latency low","Exercise concurrency","Defend authz"],"cards":[${Array.from({ length: 5 }, (_, index) =>
      JSON.stringify({
        id: `card-${index + 1}`,
        title: `Card ${index + 1}`,
        priority: 'P1',
        risk: 'Low',
        steps: ['a', 'b', 'c'],
        expected: 'done',
      })
    ).join(',')}]}`;
    const parsed = parseModelResponse(raw);
    expect(parsed.cards[0]).toMatchObject({ id: 'card-1', title: 'Card 1' });
  });

  it('throws when schema validation fails', () => {
    const raw = JSON.stringify({ summary: '', objectives: [], cards: [{ title: 'Missing fields' }] });
    expect(() => parseModelResponse(raw)).toThrow('Model response failed schema validation.');
  });
});

describe('buildPrompt', () => {
  it('requires explicit not documented callouts for missing doc-backed info', () => {
    const prompt = buildPrompt({
      instruction: 'Generate tests',
      documents: [{ documentName: 'doc/1', originalName: 'spec.pdf' }],
      fileSearchStoreName: 'store',
      traceId: 'trace-docs',
      model: 'models/gemini-2.5-flash',
    });

    expect(prompt).toContain('Not documented in uploaded materials');
    expect(prompt).toContain('Never cite a document for facts it does not contain');
  });

  it('requires explicit not documented callouts for prompt-only runs', () => {
    const prompt = buildPrompt({
      instruction: 'Generate tests',
      documents: [],
      fileSearchStoreName: undefined,
      traceId: 'trace-prompt',
      model: 'models/gemini-2.5-flash',
    });

    expect(prompt).toContain('Not documented in prompt');
    expect(prompt).toContain('Never pretend the prompt contains details it does not');
  });
});
