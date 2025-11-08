import path from 'node:path';
import type { DocumentMetadataInput } from '@/types/document-metadata';

export const buildDocumentMetadata = (input: DocumentMetadataInput) => {
  return {
    doc_type: inferDocumentType(input.mimeType, input.originalName),
    doc_version: input.createdAt ?? new Date().toISOString(),
    chunk_count: input.chunkCount,
    checksum: input.checksum,
    doc_original_name: input.originalName,
    source_mime_type: input.mimeType,
    text_adapter: input.adapter,
  };
}

const inferDocumentType = (mimeType: string, originalName: string) => {
  const normalizedMime = mimeType.toLowerCase();
  if (normalizedMime.includes('pdf')) return 'pdf';
  if (normalizedMime.includes('word') || normalizedMime.includes('docx')) return 'docx';
  if (normalizedMime.includes('markdown') || normalizedMime.includes('md')) return 'markdown';
  if (normalizedMime.startsWith('text/')) return 'text';

  const ext = path.extname(originalName).toLowerCase();
  if (ext === '.pdf') return 'pdf';
  if (ext === '.docx' || ext === '.doc') return 'docx';
  if (ext === '.md' || ext === '.markdown') return 'markdown';
  if (ext === '.txt') return 'text';
  return 'unknown';
}
