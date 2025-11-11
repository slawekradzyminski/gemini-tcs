import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { MAX_PROJECT_FILE_SEARCH_BYTES } from '@/lib/constants/uploads';

vi.mock('@/lib/server/ingestion-queue', () => ({
  enqueueIngestionJob: vi.fn(),
}));

let tmpDir: string;

const writeLedger = async (uploadId: string, size: number) => {
  const dir = path.join(tmpDir, uploadId);
  await fs.mkdir(dir, { recursive: true });
  const metadata = {
    uploadId,
    originalName: 'seed.doc',
    storedFileName: 'seed.doc',
    mimeType: 'application/msword',
    size,
    checksum: 'seed-checksum',
    createdAt: new Date().toISOString(),
    ingestion: {
      status: 'ready',
      attempts: 1,
      updatedAt: new Date().toISOString(),
      lastSuccessAt: new Date().toISOString(),
    },
  };
  await fs.writeFile(path.join(dir, 'metadata.json'), JSON.stringify(metadata, null, 2));
}

beforeEach(async () => {
  tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'save-upload-'));
  process.env.TMP_DIR = tmpDir;
  process.env.GEMINI_API_KEY = 'test-key';
  process.env.GEMINI_FILE_SEARCH_STORE_DISPLAY_NAME = 'qa-testcases-store';
  vi.resetModules();
});

afterEach(async () => {
  await fs.rm(tmpDir, { recursive: true, force: true });
});

describe('saveUpload', () => {
  it('persists files to TMP_DIR and writes metadata', async () => {
    const uploadsModule = await import('@/lib/server/uploads');
    const fileContents = 'hello world';
    const file = new File([fileContents], 'notes.md', { type: 'text/markdown' });
    const buffer = Buffer.from(fileContents);
    (file as File & { arrayBuffer?: () => Promise<ArrayBuffer> }).arrayBuffer = async () =>
      buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);

    const saved = await uploadsModule.saveUpload(file);
    expect(saved.name).toBe('notes.md');
    expect(saved.status).toBe('ready');

    const ledger = await uploadsModule.readUploadLedger(saved.id);
    expect(ledger.originalName).toBe('notes.md');

    const storedContents = await fs.readFile(
      path.join(tmpDir, saved.id, ledger.storedFileName),
      'utf8'
    );
    expect(storedContents).toBe(fileContents);
  });

  it('rejects uploads when the free tier project quota is exceeded', async () => {
    const uploadsModule = await import('@/lib/server/uploads');
    await writeLedger('existing-upload', MAX_PROJECT_FILE_SEARCH_BYTES - 1024);

    const size = 2048;
    const buffer = Buffer.alloc(size, 'a');
    const file = new File([buffer], 'overflow.md', { type: 'text/markdown' });
    (file as File & { arrayBuffer?: () => Promise<ArrayBuffer> }).arrayBuffer = async () =>
      buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);

    await expect(uploadsModule.saveUpload(file)).rejects.toThrow(/1GB/i);
  });
});
