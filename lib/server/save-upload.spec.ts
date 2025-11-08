import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

vi.mock('@/lib/server/ingestion-queue', () => ({
  enqueueIngestionJob: vi.fn(),
}));

let tmpDir: string;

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
});
