export type ChunkConfig = {
  maxTokensPerChunk: number;
  maxOverlapTokens: number;
};

export type ChunkTextResult = {
  chunks: string[];
  tokensPerChunk: number[];
};
