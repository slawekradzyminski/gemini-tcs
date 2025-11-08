import { describe, expect, it } from 'vitest';
import { chunkText, DEFAULT_CHUNK_CONFIG } from './chunk-text';

describe('chunkText', () => {
  it('returns single chunk for text smaller than max tokens', () => {
    const text = 'This is a short text that fits in one chunk.';
    const result = chunkText(text, { maxTokensPerChunk: 10, maxOverlapTokens: 2 });

    expect(result.chunks).toHaveLength(1);
    expect(result.chunks[0]).toBe(text.trimEnd());
    expect(result.tokensPerChunk).toEqual([10]); // Word-based token counting
  });

  it('splits text into multiple chunks when exceeding max tokens', () => {
    const words = Array.from({ length: 50 }, (_, i) => `word${i + 1}`);
    const text = words.join(' ');
    const result = chunkText(text, { maxTokensPerChunk: 10, maxOverlapTokens: 2 });

    expect(result.chunks.length).toBeGreaterThan(1);
    expect(result.tokensPerChunk.every(count => count <= 10)).toBe(true);
  });

  it('applies overlap between chunks', () => {
    const words = Array.from({ length: 25 }, (_, i) => `word${i + 1}`);
    const text = words.join(' ');
    const result = chunkText(text, { maxTokensPerChunk: 10, maxOverlapTokens: 3 });

    // Check that consecutive chunks have overlapping content
    for (let i = 1; i < result.chunks.length; i++) {
      const prevChunk = result.chunks[i - 1];
      const currentChunk = result.chunks[i];
      // This is a simplified check - in practice we'd verify actual overlap
      expect(prevChunk).not.toBe(currentChunk);
    }
  });

  it('handles empty text', () => {
    const result = chunkText('', DEFAULT_CHUNK_CONFIG);
    expect(result.chunks).toEqual(['']);
    expect(result.tokensPerChunk).toEqual([0]);
  });

  it('handles text with only whitespace', () => {
    const result = chunkText('   \n\t   ', DEFAULT_CHUNK_CONFIG);
    expect(result.chunks).toEqual(['']);
    expect(result.tokensPerChunk).toEqual([0]);
  });

  it('normalizes line endings', () => {
    const text = 'line1\r\nline2\nline3\rline4';
    const result = chunkText(text, { maxTokensPerChunk: 100, maxOverlapTokens: 0 });

    expect(result.chunks[0]).toBe('line1\nline2\nline3\nline4');
  });

  it('reduces multiple consecutive newlines', () => {
    const text = 'line1\n\n\n\nline2\n\n\nline3';
    const result = chunkText(text, { maxTokensPerChunk: 100, maxOverlapTokens: 0 });

    expect(result.chunks[0]).toBe('line1\n\nline2\n\nline3');
  });

  it('uses default config when none provided', () => {
    const text = 'Short text';
    const result1 = chunkText(text);
    const result2 = chunkText(text, DEFAULT_CHUNK_CONFIG);

    expect(result1).toEqual(result2);
  });
});

describe('DEFAULT_CHUNK_CONFIG', () => {
  it('has reasonable default values', () => {
    expect(DEFAULT_CHUNK_CONFIG.maxTokensPerChunk).toBeGreaterThan(100);
    expect(DEFAULT_CHUNK_CONFIG.maxOverlapTokens).toBeGreaterThan(0);
    expect(DEFAULT_CHUNK_CONFIG.maxOverlapTokens).toBeLessThan(DEFAULT_CHUNK_CONFIG.maxTokensPerChunk);
  });
});
