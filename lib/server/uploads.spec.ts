import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

let tmpDir: string;

async function writeLedger(uploadId: string, status: 'ready' | 'failed', overrides: Record<string, unknown> = {}) {
  const uploadDir = path.join(tmpDir, uploadId);
  await fs.mkdir(uploadDir, { recursive: true });
  const metadata = {
    uploadId,
    originalName: 'spec.pdf',
    storedFileName: 'spec.pdf',
    mimeType: 'application/pdf',
    size: 1,
    checksum: 'abc',
    createdAt: new Date().toISOString(),
    ingestion: {
      status,
      attempts: status === 'ready' ? 1 : 0,
      updatedAt: new Date().toISOString(),
      ...(status === 'failed' ? { error: 'bad ingestion' } : {}),
    },
    ...overrides,
  };
  await fs.writeFile(path.join(uploadDir, 'metadata.json'), JSON.stringify(metadata, null, 2));
}

beforeEach(async () => {
  tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'gemini-upload-'));
  process.env.TMP_DIR = tmpDir;
  process.env.GEMINI_API_KEY = 'test-key';
  process.env.GEMINI_FILE_SEARCH_STORE_DISPLAY_NAME = 'qa-testcases-store';
  vi.resetModules();
});

afterEach(async () => {
  await fs.rm(tmpDir, { recursive: true, force: true });
});

describe('waitForIngestionReady', () => {
  it('resolves when ledger is ready', async () => {
    await writeLedger('upload-ready', 'ready');
    const { waitForIngestionReady } = await import('@/lib/server/uploads');
    const ledger = await waitForIngestionReady('upload-ready', { pollIntervalMs: 10, timeoutMs: 100 });
    expect(ledger.ingestion.status).toBe('ready');
  });

  it('throws when ledger failed', async () => {
    await writeLedger('upload-failed', 'failed');
    const { waitForIngestionReady } = await import('@/lib/server/uploads');
    await expect(waitForIngestionReady('upload-failed', { pollIntervalMs: 10, timeoutMs: 100 })).rejects.toThrow('bad ingestion');
  });
});
