import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { prepareFileForIngestion } from '@/lib/doc-processing/prepare-upload';

let tmpDir: string;

beforeEach(async () => {
  tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'prep-upload-'));
});

afterEach(async () => {
  await fs.rm(tmpDir, { recursive: true, force: true });
});

describe('prepareFileForIngestion', () => {
  const baseOptions = {
    originalName: 'notes.txt',
    checksum: 'abc123',
    createdAt: '2024-01-01T00:00:00.000Z',
  };

  it('normalizes text files when mime type is textual and tags metadata', async () => {
    const filePath = path.join(tmpDir, 'notes.txt');
    await fs.writeFile(filePath, 'Line 1\r\n\r\n\r\nLine 2   \r\n');

    const prepared = await prepareFileForIngestion(filePath, {
      mimeType: 'text/plain',
      ...baseOptions,
    });
    const contents = await fs.readFile(prepared.filePath, 'utf8');

    expect(prepared.filePath).toMatch(/\.normalized\.txt$/);
    expect(prepared.mimeType).toBe('text/plain');
    expect(contents).toBe('Line 1\n\nLine 2\n');
    expect(prepared.metadata).toMatchObject({
      doc_type: 'text',
      chunk_count: 1,
      checksum: 'abc123',
    });

    await prepared.cleanup?.();
    await expect(fs.access(prepared.filePath)).rejects.toThrow();
  });

  it('returns original file for unsupported inputs', async () => {
    const filePath = path.join(tmpDir, 'diagram.bin');
    await fs.writeFile(filePath, 'fake-binary');

    const prepared = await prepareFileForIngestion(filePath, {
      mimeType: 'application/octet-stream',
      ...baseOptions,
    });

    expect(prepared.filePath).toBe(filePath);
    expect(prepared.mimeType).toBe('application/octet-stream');
    expect(prepared.cleanup).toBeUndefined();
    expect(prepared.metadata).toBeUndefined();
  });
});
