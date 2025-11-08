import { describe, expect, it, vi } from 'vitest';
import { getUploadDir, getStoredFilePath } from './uploads';

// Mock serverEnv at module level
vi.mock('@/lib/env/server', () => ({
  serverEnv: {
    TMP_DIR: '/tmp/uploads',
  },
}));

describe('getUploadDir', () => {
  it('returns correct upload directory path', () => {
    const uploadId = 'upload-123';
    const result = getUploadDir(uploadId);
    expect(result).toBe('/tmp/uploads/upload-123');
  });
});

describe('getStoredFilePath', () => {
  it('returns correct stored file path', () => {
    const uploadId = 'upload-123';
    const storedFileName = 'file.pdf';
    const result = getStoredFilePath(uploadId, storedFileName);
    expect(result).toBe('/tmp/uploads/upload-123/file.pdf');
  });
});
