import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/server/ingestion-queue', () => ({
  enqueueIngestionJob: vi.fn(),
}));

describe('validateFile', () => {
  // Mock the validateFile function by testing it through saveUpload
  // since it's an internal function. We can test the error cases.

  it('throws UploadError for invalid file type', async () => {
    const file = new File(['content'], 'test.exe', { type: 'application/x-msdownload' });

    // We can't directly test validateFile since it's private, but we can test
    // that saveUpload rejects invalid files
    const { saveUpload } = await import('./uploads');

    // Mock environment variables
    process.env.TMP_DIR = '/tmp';
    process.env.GEMINI_API_KEY = 'test-key';
    process.env.GEMINI_FILE_SEARCH_STORE_DISPLAY_NAME = 'test-store';

    await expect(saveUpload(file)).rejects.toThrow('Unsupported file type');
  });

  // Note: Oversized file validation is tested in integration tests
  // since it requires complex file system mocking

  it('throws UploadError for empty files', async () => {
    const file = new File([], 'empty.pdf', { type: 'application/pdf' });

    const { saveUpload } = await import('./uploads');

    // Mock environment variables
    process.env.TMP_DIR = '/tmp';
    process.env.GEMINI_API_KEY = 'test-key';
    process.env.GEMINI_FILE_SEARCH_STORE_DISPLAY_NAME = 'test-store';

    await expect(saveUpload(file)).rejects.toThrow('Skip empty files');
  });

  it('falls back to markdown mime when browser reports octet-stream', async () => {
    const file = new File(['# spec'], 'README.md', { type: 'application/octet-stream' });
    (file as { arrayBuffer(): Promise<ArrayBuffer> }).arrayBuffer = async () =>
      new Uint8Array(Buffer.from('# spec')).buffer;

    const { saveUpload } = await import('./uploads');

    process.env.TMP_DIR = '/tmp';
    process.env.GEMINI_API_KEY = 'test-key';
    process.env.GEMINI_FILE_SEARCH_STORE_DISPLAY_NAME = 'test-store';

    await expect(saveUpload(file)).resolves.toMatchObject({ type: 'text/markdown' });
  });
});
