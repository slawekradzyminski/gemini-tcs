import crypto from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { UploadLedger } from '@/lib/server/uploads';
import type { DocumentContext } from '@/types/generation';

const createLedger = (
  overrides: Partial<Omit<UploadLedger, 'ingestion'>> & {
    ingestion?: Partial<UploadLedger['ingestion']>;
  } = {}
): UploadLedger => ({
  uploadId: overrides.uploadId ?? crypto.randomUUID(),
  originalName: overrides.originalName ?? 'spec.pdf',
  storedFileName: overrides.storedFileName ?? 'spec.pdf',
  mimeType: overrides.mimeType ?? 'application/pdf',
  size: overrides.size ?? 1024,
  checksum: overrides.checksum ?? 'abc',
  createdAt: overrides.createdAt ?? new Date().toISOString(),
  ingestion: {
    status: overrides.ingestion?.status ?? 'ready',
    attempts: overrides.ingestion?.attempts ?? 1,
    updatedAt: overrides.ingestion?.updatedAt ?? new Date().toISOString(),
    documentName: overrides.ingestion?.documentName ?? 'fileSearch/doc-1',
    documentDisplayName:
      overrides.ingestion?.documentDisplayName ?? overrides.originalName ?? 'spec.pdf',
    fileSearchStoreName:
      overrides.ingestion?.fileSearchStoreName ?? 'fileSearchStores/store-default',
    error: overrides.ingestion?.error,
    lastErrorAt: overrides.ingestion?.lastErrorAt,
    lastSuccessAt: overrides.ingestion?.lastSuccessAt ?? new Date().toISOString(),
    ...overrides.ingestion,
  },
});

const waitForIngestionReady = vi.fn<(uploadId: string) => Promise<UploadLedger>>();
const streamTestCaseGeneration = vi.fn<
  (options: Record<string, unknown>) => Promise<{ rawOutput: string; usage: Record<string, unknown> }>
>();
const parseModelResponse = vi.fn<
  (raw: string) => { summary: string; objectives: string[]; cards: Array<Record<string, unknown>> }
>();
const summarizeUploadsForPrompt = vi.fn<
  (ledgers: UploadLedger[]) => DocumentContext[]
>();
const recordStoreEvent = vi.fn<(event: unknown) => void>();

vi.mock('@/lib/server/uploads', () => ({
  waitForIngestionReady,
}));

vi.mock('@/lib/server/generation', () => ({
  streamTestCaseGeneration: streamTestCaseGeneration,
  parseModelResponse: parseModelResponse,
  summarizeUploadsForPrompt: summarizeUploadsForPrompt,
}));

vi.mock('@/lib/server/observability', () => ({
  recordStoreEvent,
}));

const readEvents = async (response: Response) => {
  const reader = response.body?.getReader();
  if (!reader) return [];
  const decoder = new TextDecoder();
  let buffer = '';
  while (true) {
    const { value, done } = await reader.read();
    if (done) {
      buffer += decoder.decode();
      break;
    }
    buffer += decoder.decode(value, { stream: true });
  }
  return buffer
    .trim()
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line));
};

describe('POST /api/generate', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    waitForIngestionReady.mockResolvedValue(createLedger());
    streamTestCaseGeneration.mockResolvedValue({
      rawOutput: '{"summary":"Products"}',
      usage: { tokens: 42 },
    });
    parseModelResponse.mockReturnValue({
      summary: 'Products API overview',
      objectives: ['Cover happy path'],
      cards: [
        {
          id: 'card-1',
          title: 'Validate /products',
          priority: 'P1',
          risk: 'Medium',
          steps: ['call endpoint'],
          expected: '200',
        },
      ],
    });
    summarizeUploadsForPrompt.mockReturnValue([]);
  });

  it('streams plan and cards for prompt-only payloads', async () => {
    const { POST } = await import('./route');
    const request = new Request('http://localhost/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: { instruction: 'Generate API /products coverage' },
        uploads: [],
        model: 'models/gemini-2.5-flash',
      }),
    });

    const response = await POST(request);
    expect(response.status).toBe(200);
    const events = await readEvents(response as unknown as Response);
    expect(streamTestCaseGeneration).toHaveBeenCalledWith(
      expect.objectContaining({
        documents: [],
        fileSearchStoreName: undefined,
        model: 'models/gemini-2.5-flash',
      })
    );
    expect(events.some((event) => event.type === 'plan')).toBe(true);
    expect(events.some((event) => event.type === 'card')).toBe(true);
    expect(events.at(-1)).toMatchObject({ type: 'done', usage: { tokens: 42 } });
  });

  it('waits for ingestion readiness and records selected documents', async () => {
    const { POST } = await import('./route');
    const ledger = createLedger({
      uploadId: 'upload-1',
      originalName: 'api-docs.json',
      ingestion: {
        documentName: 'fileSearch/doc-1',
        fileSearchStoreName: 'fileSearchStores/store-1',
      },
    });
    waitForIngestionReady.mockResolvedValue(ledger);
    summarizeUploadsForPrompt.mockReturnValue([
      { documentName: 'fileSearch/doc-1', originalName: 'api-docs.json' },
    ]);

    const request = new Request('http://localhost/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: { instruction: 'Generate API /products coverage' },
        uploads: [{ id: 'upload-1', name: 'api-docs.json', status: 'ready' }],
        model: 'models/gemini-2.5-flash',
      }),
    });

    const response = await POST(request);
    const events = await readEvents(response as unknown as Response);
    expect(waitForIngestionReady).toHaveBeenCalledWith('upload-1');
    expect(summarizeUploadsForPrompt).toHaveBeenCalledWith([ledger]);
    expect(recordStoreEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'store.documents.selected',
        payload: expect.objectContaining({
          fileSearchStoreName: 'fileSearchStores/store-1',
        }),
      })
    );
    expect(streamTestCaseGeneration).toHaveBeenCalledWith(
      expect.objectContaining({
        documents: [{ documentName: 'fileSearch/doc-1', originalName: 'api-docs.json' }],
        fileSearchStoreName: 'fileSearchStores/store-1',
      })
    );
    expect(events.some((event) => event.type === 'card')).toBe(true);
  });

  it('returns 400 when payload validation fails', async () => {
    const { POST } = await import('./route');
    const request = new Request('http://localhost/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: { instruction: '' }, uploads: [] }),
    });

    const response = await POST(request);
    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body.error).toBe('Provide a prompt for Gemini.');
  });

  it('emits an error event when uploads span multiple stores', async () => {
    const { POST } = await import('./route');
    waitForIngestionReady.mockResolvedValueOnce(
      createLedger({
        uploadId: 'upload-1',
        ingestion: { fileSearchStoreName: 'fileSearchStores/store-a' },
      })
    );
    waitForIngestionReady.mockResolvedValueOnce(
      createLedger({
        uploadId: 'upload-2',
        ingestion: { fileSearchStoreName: 'fileSearchStores/store-b' },
      })
    );

    const request = new Request('http://localhost/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: { instruction: 'Generate API /products coverage' },
        uploads: [
          { id: 'upload-1', name: 'api-a.json', status: 'ready' },
          { id: 'upload-2', name: 'api-b.json', status: 'ready' },
        ],
        model: 'models/gemini-2.5-flash',
      }),
    });

    const response = await POST(request);
    const events = await readEvents(response as unknown as Response);
    const errorEvent = events.find((event) => event.type === 'error');
    expect(errorEvent?.message).toContain('Uploads span multiple File Search stores');
    expect(recordStoreEvent).not.toHaveBeenCalled();
  });
});
