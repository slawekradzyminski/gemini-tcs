import { describe, expect, it } from 'vitest';
import {
  MAX_FILE_BYTES,
  ALLOWED_MIME_TYPES,
  FILE_SEARCH_SUPPORTED_MIME_TYPES,
  METADATA_FILE_NAME,
  EXTENSION_MIME_FALLBACKS,
} from './uploads';

describe('MAX_FILE_BYTES', () => {
  it('is set to 20MB', () => {
    expect(MAX_FILE_BYTES).toBe(20 * 1024 * 1024);
  });

  it('is a reasonable file size limit', () => {
    expect(MAX_FILE_BYTES).toBeGreaterThan(1024 * 1024); // > 1MB
    expect(MAX_FILE_BYTES).toBeLessThan(100 * 1024 * 1024); // < 100MB
  });
});

describe('ALLOWED_MIME_TYPES', () => {
  it('is a Set containing supported MIME types', () => {
    expect(ALLOWED_MIME_TYPES).toBeInstanceOf(Set);
    const normalizedCount = new Set(FILE_SEARCH_SUPPORTED_MIME_TYPES.map((value) => value.toLowerCase())).size;
    expect(ALLOWED_MIME_TYPES.size).toBe(normalizedCount);
  });

  it('includes common document types', () => {
    expect(ALLOWED_MIME_TYPES.has('application/pdf')).toBe(true);
    expect(ALLOWED_MIME_TYPES.has('text/plain')).toBe(true);
    expect(ALLOWED_MIME_TYPES.has('text/markdown')).toBe(true);
  });

  it('tracks less common File Search formats', () => {
    expect(ALLOWED_MIME_TYPES.has('application/vnd.jupyter')).toBe(true);
    expect(ALLOWED_MIME_TYPES.has('text/x-python')).toBe(true);
    expect(ALLOWED_MIME_TYPES.has('application/zip')).toBe(true);
    expect(ALLOWED_MIME_TYPES.has('application/octet-stream')).toBe(true);
  });
});

describe('METADATA_FILE_NAME', () => {
  it('is set to metadata.json', () => {
    expect(METADATA_FILE_NAME).toBe('metadata.json');
  });

  it('has json extension', () => {
    expect(METADATA_FILE_NAME).toMatch(/\.json$/);
  });
});

describe('EXTENSION_MIME_FALLBACKS', () => {
  it('maps markdown extensions to text/markdown', () => {
    expect(EXTENSION_MIME_FALLBACKS.get('.md')).toBe('text/markdown');
    expect(EXTENSION_MIME_FALLBACKS.get('.markdown')).toBe('text/markdown');
  });

  it('includes JSON and CSV helpers', () => {
    expect(EXTENSION_MIME_FALLBACKS.get('.json')).toBe('application/json');
    expect(EXTENSION_MIME_FALLBACKS.get('.csv')).toBe('text/csv');
  });
});
