import { describe, expect, it } from 'vitest';
import { normalizeText } from './text-extractor';

describe('normalizeText', () => {
  it('normalizes line endings to Unix style', () => {
    const input = 'line1\r\nline2\nline3\rline4';
    const result = normalizeText(input);
    expect(result).toBe('line1\nline2\nline3\nline4\n');
  });

  it('reduces multiple consecutive newlines', () => {
    const input = 'line1\n\n\n\nline2\n\n\nline3';
    const result = normalizeText(input);
    expect(result).toBe('line1\n\nline2\n\nline3\n');
  });

  it('handles mixed whitespace', () => {
    const input = 'line1\r\n\n\r\n\nline2';
    const result = normalizeText(input);
    expect(result).toBe('line1\n\nline2\n');
  });

  it('trims trailing whitespace but adds final newline', () => {
    const input = 'text with spaces   \n\n';
    const result = normalizeText(input);
    expect(result).toBe('text with spaces\n');
  });

  it('handles empty string', () => {
    const result = normalizeText('');
    expect(result).toBe('\n');
  });

  it('preserves single newlines between content', () => {
    const input = 'line1\nline2\nline3';
    const result = normalizeText(input);
    expect(result).toBe('line1\nline2\nline3\n');
  });
});
