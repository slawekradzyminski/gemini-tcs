import { describe, expect, it, vi, beforeEach } from 'vitest';

const chunkText = JSON.stringify({
  cards: [
    {
      id: 'card-9',
      title: 'Ensure service responds',
      priority: 'P0',
      risk: 'Low',
      steps: ['Ping'],
      expected: 'Success',
    },
  ],
});

const streamChunks = [
  {
    candidates: [
      {
        content: {
          parts: [{ text: chunkText }],
        },
      },
    ],
    usageMetadata: { promptTokenCount: 1 },
  },
];

vi.mock('@/lib/server/file-search', () => ({
  getGeminiClient: () => ({
    models: {
      generateContentStream: async function* () {
        for (const chunk of streamChunks) {
          yield chunk;
        }
      },
    },
  }),
}));

beforeEach(() => {
  vi.resetModules();
});

describe('streamTestCaseGeneration', () => {
  it('streams raw text and returns usage metadata', async () => {
    const { streamTestCaseGeneration, parseCardsFromResponse } = await import('@/lib/server/generation');

    const deltas: string[] = [];
    const result = await streamTestCaseGeneration({
      instruction: 'Generate tests',
      presetLabel: 'Smoke',
      documents: [{ documentName: 'doc/1', originalName: 'spec.pdf' }],
      fileSearchStoreName: 'fileSearchStores/store-1',
      traceId: 'test-trace-stream',
      onTextChunk: (text) => deltas.push(text),
    });

    expect(deltas).toHaveLength(1);
    const cards = parseCardsFromResponse(result.rawOutput);
    expect(cards[0]).toMatchObject({ id: 'card-9', title: 'Ensure service responds' });
    expect(result.usage?.promptTokenCount).toBe(1);
  });
});
