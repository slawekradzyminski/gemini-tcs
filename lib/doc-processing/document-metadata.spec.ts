import { describe, expect, it } from 'vitest';
import { buildDocumentMetadata } from './document-metadata';

describe('buildDocumentMetadata', () => {
  it('builds complete metadata object', () => {
    const input = {
      originalName: 'requirements.pdf',
      mimeType: 'application/pdf',
      checksum: 'abc123',
      chunkCount: 5,
      adapter: 'pdf',
      createdAt: '2024-01-01T10:00:00.000Z',
    };

    const result = buildDocumentMetadata(input);

    expect(result).toEqual({
      doc_type: 'pdf',
      doc_version: '2024-01-01T10:00:00.000Z',
      chunk_count: 5,
      checksum: 'abc123',
      doc_original_name: 'requirements.pdf',
      source_mime_type: 'application/pdf',
      text_adapter: 'pdf',
    });
  });

  it('uses current timestamp when createdAt not provided', () => {
    const input = {
      originalName: 'test.md',
      mimeType: 'text/markdown',
      checksum: 'def456',
      chunkCount: 2,
      adapter: 'markdown',
    };

    const result = buildDocumentMetadata(input);

    expect(result.doc_version).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    expect(result.doc_type).toBe('markdown');
  });

  it('infers doc type from file extension when MIME type is unknown', () => {
    const input = {
      originalName: 'document.docx',
      mimeType: 'application/octet-stream',
      checksum: 'ghi789',
      chunkCount: 1,
      adapter: 'docx',
    };

    const result = buildDocumentMetadata(input);
    expect(result.doc_type).toBe('docx');
  });

  it('maps MIME types to document types correctly', () => {
    const testCases = [
      { mimeType: 'application/pdf', expected: 'pdf' },
      { mimeType: 'application/msword', expected: 'docx' },
      { mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', expected: 'docx' },
      { mimeType: 'text/markdown', expected: 'markdown' },
      { mimeType: 'text/plain', expected: 'text' },
      { mimeType: 'unknown/type', originalName: 'file.pdf', expected: 'pdf' },
      { mimeType: 'unknown/type', originalName: 'file.unknown', expected: 'unknown' },
    ];

    testCases.forEach(({ mimeType, originalName = 'test', expected }) => {
      const input = {
        originalName,
        mimeType,
        checksum: 'test',
        chunkCount: 1,
        adapter: 'test',
      };

      const result = buildDocumentMetadata(input);
      expect(result.doc_type).toBe(expected);
    });
  });
});
