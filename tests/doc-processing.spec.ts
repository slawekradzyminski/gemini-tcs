import { describe, expect, it } from 'vitest';
import { chunkText, DEFAULT_CHUNK_CONFIG } from '@/lib/doc-processing/chunk-text';
import { buildDocumentMetadata } from '@/lib/doc-processing/document-metadata';

describe('chunkText', () => {
  it('splits text into overlapping chunks', () => {
    const text = Array.from({ length: 50 }, (_, index) => `token${index + 1}`).join(' ');
    const result = chunkText(text, { maxTokensPerChunk: 10, maxOverlapTokens: 2 });

    expect(result.chunks.length).toBeGreaterThan(1);
    expect(result.tokensPerChunk[0]).toBe(10);
    expect(result.tokensPerChunk[1]).toBe(10);
  });

  it('returns single empty chunk when text is blank', () => {
    const result = chunkText('', DEFAULT_CHUNK_CONFIG);
    expect(result.chunks).toEqual(['']);
    expect(result.tokensPerChunk).toEqual([0]);
  });
});

describe('buildDocumentMetadata', () => {
  it('captures doc type, checksum, and chunk count', () => {
    const metadata = buildDocumentMetadata({
      originalName: 'spec.md',
      mimeType: 'text/markdown',
      checksum: 'abc',
      chunkCount: 3,
      adapter: 'markdown',
      createdAt: '2024-01-01T00:00:00.000Z',
    });

    expect(metadata).toMatchObject({
      doc_type: 'markdown',
      chunk_count: 3,
      checksum: 'abc',
      text_adapter: 'markdown',
      doc_version: '2024-01-01T00:00:00.000Z',
    });
  });
});
