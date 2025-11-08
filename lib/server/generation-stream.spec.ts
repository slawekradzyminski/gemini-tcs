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

const generateContentStreamMock = vi.fn();

vi.mock('@/lib/server/file-search', () => ({
  getGeminiClient: () => ({
    models: {
      generateContentStream: (...args: unknown[]) => generateContentStreamMock(...args),
    },
  }),
}));

beforeEach(() => {
  vi.resetModules();
  generateContentStreamMock.mockReset();
  generateContentStreamMock.mockImplementation(async function* () {
    for (const chunk of streamChunks) {
      yield chunk;
    }
  });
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
      model: 'models/gemini-2.5-flash',
      onTextChunk: (text) => deltas.push(text),
    });

    expect(deltas).toHaveLength(1);
    const parsed = parseModelResponse(result.rawOutput);
    expect(parsed.summary).toContain('Service health');
    expect(parsed.objectives).toHaveLength(3);
    expect(parsed.cards[0]).toMatchObject({ id: 'card-1', title: 'Ensure service responds 1' });
    expect(result.usage?.promptTokenCount).toBe(1);

    const call = generateContentStreamMock.mock.calls[0][0];
    expect(call.model).toBe('models/gemini-2.5-flash');
    expect(call.tools[0].fileSearch.fileSearchStoreNames).toEqual(['fileSearchStores/store-1']);
  });

  it('omits file search tooling when no uploads were provided', async () => {
    const { streamTestCaseGeneration } = await import('@/lib/server/generation');

    await streamTestCaseGeneration({
      instruction: 'Prompt-only generation',
      documents: [],
      fileSearchStoreName: undefined,
      traceId: 'prompt-only-trace',
      model: 'models/gemini-2.5-pro',
    });

    const call = generateContentStreamMock.mock.calls.at(-1)![0];
    expect(call.model).toBe('models/gemini-2.5-pro');
    expect(call.tools).toBeUndefined();
    expect(call.toolConfig).toBeUndefined();
  });
});
