export type ChunkConfig = {
  maxTokensPerChunk: number;
  maxOverlapTokens: number;
};

export type ChunkTextResult = {
  chunks: string[];
  tokensPerChunk: number[];
};

export const DEFAULT_CHUNK_CONFIG: ChunkConfig = {
  maxTokensPerChunk: 400,
  maxOverlapTokens: 40,
};

export function chunkText(text: string, config: ChunkConfig = DEFAULT_CHUNK_CONFIG): ChunkTextResult {
  const normalizedInput = text.replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n');
  const tokenSource = normalizedInput.trim();
  if (!tokenSource) {
    return { chunks: [''], tokensPerChunk: [0] };
  }

  const tokens = tokenSource.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) {
    return { chunks: [''], tokensPerChunk: [0] };
  }

  const maxTokens = Math.max(1, config.maxTokensPerChunk);
  if (tokens.length <= maxTokens) {
    return {
      chunks: [normalizedInput.trimEnd()],
      tokensPerChunk: [tokens.length],
    };
  }

  const overlap = Math.min(Math.max(0, config.maxOverlapTokens), maxTokens - 1);
  const stride = Math.max(1, maxTokens - overlap);

  const chunks: string[] = [];
  const tokensPerChunk: number[] = [];

  for (let start = 0; start < tokens.length; start += stride) {
    const slice = tokens.slice(start, start + maxTokens);
    chunks.push(slice.join(' '));
    tokensPerChunk.push(slice.length);
    if (slice.length < maxTokens) {
      break;
    }
  }

  return { chunks, tokensPerChunk };
}
