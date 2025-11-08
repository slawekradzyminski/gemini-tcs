import { describe, expect, it } from 'vitest';
import {
  MAX_FILE_BYTES,
  ALLOWED_MIME_TYPES,
  ALLOWED_EXTENSIONS,
  METADATA_FILE_NAME,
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
    expect(ALLOWED_MIME_TYPES.size).toBeGreaterThan(0);
  });

  it('includes common document types', () => {
    expect(ALLOWED_MIME_TYPES.has('application/pdf')).toBe(true);
    expect(ALLOWED_MIME_TYPES.has('text/plain')).toBe(true);
    expect(ALLOWED_MIME_TYPES.has('text/markdown')).toBe(true);
  });

  it('includes Word document types', () => {
    expect(ALLOWED_MIME_TYPES.has('application/msword')).toBe(true);
    expect(ALLOWED_MIME_TYPES.has('application/vnd.openxmlformats-officedocument.wordprocessingml.document')).toBe(true);
  });
});

describe('ALLOWED_EXTENSIONS', () => {
  it('is a Set containing supported file extensions', () => {
    expect(ALLOWED_EXTENSIONS).toBeInstanceOf(Set);
    expect(ALLOWED_EXTENSIONS.size).toBeGreaterThan(0);
  });

  it('includes common document extensions', () => {
    expect(ALLOWED_EXTENSIONS.has('.pdf')).toBe(true);
    expect(ALLOWED_EXTENSIONS.has('.txt')).toBe(true);
    expect(ALLOWED_EXTENSIONS.has('.md')).toBe(true);
  });

  it('includes Word document extensions', () => {
    expect(ALLOWED_EXTENSIONS.has('.doc')).toBe(true);
    expect(ALLOWED_EXTENSIONS.has('.docx')).toBe(true);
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
