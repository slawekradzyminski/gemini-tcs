import { describe, expect, it, vi, beforeEach } from 'vitest';
import type { Mock } from 'vitest';

type Ledger = {
  uploadId: string;
  storedFileName: string;
  mimeType: string;
  checksum: string;
  originalName: string;
  ingestion: {
    status: 'pending' | 'processing' | 'ready' | 'failed';
    updatedAt: string;
    documentName?: string;
    fileSearchStoreName?: string;
    documentDisplayName?: string;
    error?: string;
  };
};

const ledgerState: Record<string, Ledger> = {};

vi.mock('@/lib/server/uploads', () => {
  return {
    readUploadLedger: vi.fn(async (uploadId: string) => ledgerState[uploadId]),
    updateUploadLedger: vi.fn(async (uploadId: string, mutate: (ledger: Ledger) => Ledger) => {
      const next = mutate(ledgerState[uploadId]);
      ledgerState[uploadId] = next;
      return next;
    }),
    getStoredFilePath: vi.fn(() => '/tmp/file.txt'),
  };
});

vi.mock('@/lib/doc-processing/prepare-upload', () => ({
  prepareFileForIngestion: vi.fn(async () => ({
    filePath: '/tmp/file.txt',
    mimeType: 'text/plain',
  })),
}));

vi.mock('@/lib/server/file-search', () => ({
  uploadFileToDefaultStore: vi.fn(async () => ({
    documentName: 'fileSearch/doc-1',
    documentDisplayName: 'Readme',
    fileSearchStoreName: 'fileSearch/store-1',
  })),
}));

async function loadModule() {
  const mod = await import('@/lib/server/ingestion-queue');
  return mod;
}

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  for (const key of Object.keys(ledgerState)) {
    delete ledgerState[key];
  }
  ledgerState['upload-1'] = {
    uploadId: 'upload-1',
    storedFileName: 'file.txt',
    mimeType: 'text/plain',
    checksum: 'abc',
    originalName: 'Readme',
    ingestion: {
      status: 'pending',
      updatedAt: new Date().toISOString(),
    },
  };
});

describe('ingestion queue', () => {
  it('marks upload as ready after successful ingestion', async () => {
    const { enqueueIngestionJob } = await loadModule();

    await enqueueIngestionJob('upload-1');

    expect(ledgerState['upload-1'].ingestion.status).toBe('ready');
    expect(ledgerState['upload-1'].ingestion.documentName).toBe('fileSearch/doc-1');
  });

  it('marks upload as failed when ingestion throws', async () => {
    const fileSearchModule = await import('@/lib/server/file-search');
    const uploadFileToDefaultStore = fileSearchModule.uploadFileToDefaultStore as Mock;
    uploadFileToDefaultStore.mockRejectedValueOnce(new Error('boom'));

    const { enqueueIngestionJob } = await loadModule();

    await enqueueIngestionJob('upload-1');
    expect(ledgerState['upload-1'].ingestion.status).toBe('failed');
    expect(ledgerState['upload-1'].ingestion.error).toBe('boom');
  });
});
