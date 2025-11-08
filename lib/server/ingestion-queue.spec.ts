import { waitFor } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import type { Mock } from 'vitest';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

type Ledger = {
  uploadId: string;
  storedFileName: string;
  mimeType: string;
  checksum: string;
  originalName: string;
  ingestion: {
    status: 'pending' | 'processing' | 'ready' | 'failed';
    attempts: number;
    updatedAt: string;
    documentName?: string;
    fileSearchStoreName?: string;
    documentDisplayName?: string;
    lastErrorAt?: string;
    lastSuccessAt?: string;
    error?: string;
  };
};

const ledgerState: Record<string, Ledger> = {};
let tmpDir: string;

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

const mockPreparedMetadata = {
  doc_type: 'text',
  chunk_count: 1,
  checksum: 'abc',
};

vi.mock('@/lib/doc-processing/prepare-upload', () => ({
  prepareFileForIngestion: vi.fn(async () => ({
    filePath: '/tmp/file.txt',
    mimeType: 'text/plain',
    metadata: mockPreparedMetadata,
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

beforeEach(async () => {
  vi.resetModules();
  vi.clearAllMocks();
  for (const key of Object.keys(ledgerState)) {
    delete ledgerState[key];
  }
  tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'ingestion-queue-'));
  process.env.TMP_DIR = tmpDir;
  process.env.GEMINI_API_KEY = 'test';
  process.env.GEMINI_FILE_SEARCH_STORE_DISPLAY_NAME = 'store';
  ledgerState['upload-1'] = {
    uploadId: 'upload-1',
    storedFileName: 'file.txt',
    mimeType: 'text/plain',
    checksum: 'abc',
    originalName: 'Readme',
    ingestion: {
      status: 'pending',
      attempts: 0,
      updatedAt: new Date().toISOString(),
    },
  };
});

afterEach(async () => {
  await fs.rm(tmpDir, { recursive: true, force: true });
});

describe('ingestion queue', () => {
  it('marks upload as ready after successful ingestion', async () => {
    const { enqueueIngestionJob } = await loadModule();
    const fileSearchModule = await import('@/lib/server/file-search');
    const uploadFileToDefaultStore = fileSearchModule.uploadFileToDefaultStore as Mock;

    await enqueueIngestionJob('upload-1');
    await waitFor(() => {
      expect(ledgerState['upload-1'].ingestion.status).toBe('ready');
    }, { timeout: 4000 });
    expect(ledgerState['upload-1'].ingestion.documentName).toBe('fileSearch/doc-1');
    expect(uploadFileToDefaultStore).toHaveBeenCalledWith(
      expect.objectContaining({
        metadata: expect.objectContaining({
          doc_type: 'text',
        }),
      })
    );
  });

  it('marks upload as failed when ingestion throws', async () => {
    const fileSearchModule = await import('@/lib/server/file-search');
    const uploadFileToDefaultStore = fileSearchModule.uploadFileToDefaultStore as Mock;
    uploadFileToDefaultStore.mockRejectedValue(new Error('boom'));

    const { enqueueIngestionJob } = await loadModule();

    await enqueueIngestionJob('upload-1');
    await waitFor(() => {
      expect(ledgerState['upload-1'].ingestion.status).toBe('failed');
    }, { timeout: 6000 });
    expect(ledgerState['upload-1'].ingestion.error).toBe('boom');
    expect(ledgerState['upload-1'].ingestion.attempts).toBeGreaterThanOrEqual(3);
  });

  it('retries ingestion before failing permanently', async () => {
    const fileSearchModule = await import('@/lib/server/file-search');
    const uploadFileToDefaultStore = fileSearchModule.uploadFileToDefaultStore as Mock;
    uploadFileToDefaultStore
      .mockRejectedValueOnce(new Error('first failure'))
      .mockResolvedValueOnce({
        documentName: 'fileSearch/doc-1',
        documentDisplayName: 'Readme',
        fileSearchStoreName: 'fileSearch/store-1',
      });

    const { enqueueIngestionJob } = await loadModule();

    await enqueueIngestionJob('upload-1');

    await waitFor(() => {
      expect(ledgerState['upload-1'].ingestion.status).toBe('ready');
    }, { timeout: 4000 });
    expect(uploadFileToDefaultStore).toHaveBeenCalledTimes(2);
    expect(ledgerState['upload-1'].ingestion.attempts).toBe(2);
    expect(ledgerState['upload-1'].ingestion.lastErrorAt).toBeTruthy();
    expect(ledgerState['upload-1'].ingestion.lastSuccessAt).toBeTruthy();
  });
});
