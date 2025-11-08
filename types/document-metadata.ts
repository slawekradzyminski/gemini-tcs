export type DocumentMetadataInput = {
  originalName: string;
  mimeType: string;
  checksum: string;
  chunkCount: number;
  adapter: string;
  createdAt?: string;
};
