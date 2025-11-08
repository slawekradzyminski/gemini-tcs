import { describe, expect, it, vi, beforeEach } from 'vitest';

const chunkText = JSON.stringify({
  summary: 'Service health requires robust smoke, regression, and negative coverage.',
  objectives: [
    'Validate core uptime indicators stay green across API + UI.',
    'Ensure regressions do not reappear in deployment workflows.',
    'Probe negative paths for deployment rollbacks.',
  ],
  cards: Array.from({ length: 5 }, (_, index) => ({
    id: `card-${index + 1}`,
    title: `Ensure service responds ${index + 1}`,
    priority: 'P0',
    risk: 'Low',
    steps: ['Ping service endpoint', 'Inspect logs', 'Validate response payload'],
    expected: 'Success',
  })),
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
    const { streamTestCaseGeneration, parseModelResponse } = await import('@/lib/server/generation');

    const deltas: string[] = [];
    const result = await streamTestCaseGeneration({
      instruction: 'Generate tests',
      documents: [{ documentName: 'doc/1', originalName: 'spec.pdf' }],
      fileSearchStoreName: 'fileSearchStores/store-1',
      traceId: 'test-trace-stream',
      onTextChunk: (text) => deltas.push(text),
    });

    expect(deltas).toHaveLength(1);
    const parsed = parseModelResponse(result.rawOutput);
    expect(parsed.summary).toContain('Service health');
    expect(parsed.objectives).toHaveLength(3);
    expect(parsed.cards[0]).toMatchObject({ id: 'card-1', title: 'Ensure service responds 1' });
    expect(result.usage?.promptTokenCount).toBe(1);
  });
});
