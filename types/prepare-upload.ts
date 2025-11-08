import type { ChunkConfig } from './chunk-text';

export type PreparedFile = {
  filePath: string;
  mimeType: string;
  cleanup?: () => Promise<void>;
  metadata?: Record<string, string | number>;
};

export type PrepareOptions = {
  mimeType: string;
  originalName: string;
  checksum: string;
  createdAt?: string;
  chunkConfig?: ChunkConfig;
};
