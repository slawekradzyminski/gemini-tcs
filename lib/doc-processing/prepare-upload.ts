import path from 'node:path';
import { promises as fs } from 'node:fs';
import { chunkText, DEFAULT_CHUNK_CONFIG, type ChunkConfig } from '@/lib/doc-processing/chunk-text';
import { buildDocumentMetadata } from '@/lib/doc-processing/document-metadata';
import { extractTextFromFile } from '@/lib/doc-processing/text-extractor';

export type PreparedFile = {
  filePath: string;
  mimeType: string;
  cleanup?: () => Promise<void>;
  metadata?: Record<string, string | number>;
};

type PrepareOptions = {
  mimeType: string;
  originalName: string;
  checksum: string;
  createdAt?: string;
  chunkConfig?: ChunkConfig;
};

export async function prepareFileForIngestion(filePath: string, options: PrepareOptions): Promise<PreparedFile> {
  const extraction = await extractTextFromFile(filePath, options.mimeType);

  if (!extraction) {
    return {
      filePath,
      mimeType: options.mimeType,
    };
  }

  const chunkResult = chunkText(extraction.text, options.chunkConfig ?? DEFAULT_CHUNK_CONFIG);
  const normalizedPath = path.join(
    path.dirname(filePath),
    `${path.basename(filePath, path.extname(filePath))}.normalized.txt`
  );
  const serialized = chunkResult.chunks.join('\n\n');
  const contents = serialized.endsWith('\n') ? serialized : `${serialized}\n`;
  await fs.writeFile(normalizedPath, contents, 'utf8');

  return {
    filePath: normalizedPath,
    mimeType: 'text/plain',
    metadata: buildDocumentMetadata({
      originalName: options.originalName,
      mimeType: options.mimeType,
      checksum: options.checksum,
      chunkCount: chunkResult.chunks.length,
      adapter: extraction.adapter,
      createdAt: options.createdAt,
    }),
    cleanup: () => fs.rm(normalizedPath, { force: true }),
  };
}
