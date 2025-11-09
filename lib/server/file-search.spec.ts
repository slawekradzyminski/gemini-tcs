import { describe, expect, it, beforeEach, vi } from 'vitest';

const listStoresMock = vi.fn();
const uploadToStoreMock = vi.fn();
const waitForOperationMock = vi.fn();
const documentsGetMock = vi.fn();

vi.mock('@/lib/utils/sleep', () => ({
  sleep: () => Promise.resolve(),
}));

vi.mock('@/lib/gemini', () => ({
  listFileSearchStores: (...args: unknown[]) => listStoresMock(...args),
  uploadToFileSearchStore: (...args: unknown[]) => uploadToStoreMock(...args),
  waitForOperation: (...args: unknown[]) => waitForOperationMock(...args),
  getGeminiClient: () => ({
    fileSearchStores: {
      documents: {
        get: (...args: unknown[]) => documentsGetMock(...args),
      },
    },
  }),
}));

async function loadModule() {
  return import('@/lib/server/file-search');
}

beforeEach(() => {
  vi.resetModules();
  listStoresMock.mockReset();
  uploadToStoreMock.mockReset();
  waitForOperationMock.mockReset();
  documentsGetMock.mockReset();

  process.env.GEMINI_FILE_SEARCH_STORE_DISPLAY_NAME = 'qa-testcases-store';

  listStoresMock.mockResolvedValue([{ name: 'fileSearchStores/store-1', displayName: 'qa-testcases-store' }]);
  uploadToStoreMock.mockResolvedValue({ name: 'operations/1' });
  waitForOperationMock.mockResolvedValue({
    response: { documentName: 'fileSearchStores/store-1/documents/doc-1' },
  });
  let callCount = 0;
  documentsGetMock.mockImplementation(async () => {
    callCount += 1;
    if (callCount === 1) {
      return { state: 'STATE_PENDING' };
    }
    return { state: 'STATE_ACTIVE' };
  });
});

describe('file search helpers', () => {
  it('returns cached default store name', async () => {
    const { getDefaultFileSearchStoreName } = await loadModule();

    const first = await getDefaultFileSearchStoreName();
    const second = await getDefaultFileSearchStoreName();

    expect(first).toBe('fileSearchStores/store-1');
    expect(second).toBe('fileSearchStores/store-1');
    expect(listStoresMock).toHaveBeenCalledTimes(1);
  });

  it('throws when default store is missing', async () => {
    listStoresMock.mockResolvedValue([]);

    const { getDefaultFileSearchStoreName } = await loadModule();
    await expect(getDefaultFileSearchStoreName()).rejects.toThrow(/no file search store/i);
  });

  it('uploads files and waits for document readiness', async () => {
    const { uploadFileToDefaultStore } = await loadModule();

    const result = await uploadFileToDefaultStore({
      filePath: '/tmp/spec.txt',
      mimeType: 'text/plain',
      displayName: 'Spec',
      metadata: { checksum: 'abc' },
    });

    expect(result).toMatchObject({
      documentName: 'fileSearchStores/store-1/documents/doc-1',
      fileSearchStoreName: 'fileSearchStores/store-1',
    });
    expect(uploadToStoreMock).toHaveBeenCalledTimes(1);
    expect(waitForOperationMock).toHaveBeenCalledTimes(1);
    expect(documentsGetMock).toHaveBeenCalledTimes(2);
  });
});
