import { describe, expect, it } from 'vitest';
import { buildDocumentSummary, parseCardsFromResponse } from '@/lib/server/generation';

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

describe('parseCardsFromResponse', () => {
  it('parses valid JSON and fills missing ids', () => {
    const raw = JSON.stringify({
      cards: [
        {
          title: 'Card A',
          priority: 'P0',
          risk: 'High',
          steps: ['a', 'b', 'c'],
          expected: 'Result',
          citations: ['doc'],
        },
      ],
    });

    const cards = parseCardsFromResponse(raw);

    expect(cards).toHaveLength(1);
    expect(cards[0].title).toBe('Card A');
    expect(cards[0].id).toMatch(/^card-/);
  });

  it('coerces JSON even when wrapped in prose', () => {
    const raw = `Here you go -> {"cards":[{"id":"card-1","title":"Card A","priority":"P1","risk":"Low","steps":["a"],"expected":"done"}]}`;
    const cards = parseCardsFromResponse(raw);
    expect(cards[0]).toMatchObject({ id: 'card-1', title: 'Card A' });
  });

  it('throws when schema validation fails', () => {
    const raw = JSON.stringify({ cards: [{ title: 'Missing fields' }] });
    expect(() => parseCardsFromResponse(raw)).toThrow('Model response failed schema validation.');
  });
});
