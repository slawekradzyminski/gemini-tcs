import { describe, expect, it, beforeEach, vi } from 'vitest';

const listMock = vi.fn();
const uploadMock = vi.fn();
const operationsGetMock = vi.fn();
const documentsGetMock = vi.fn();

vi.mock('@/lib/utils/sleep', () => ({
  sleep: () => Promise.resolve(),
}));

vi.mock('@google/genai', () => {
  class FakeGoogleGenAI {
    fileSearchStores = {
      list: listMock,
      uploadToFileSearchStore: uploadMock,
      documents: {
        get: documentsGetMock,
      },
    };

    operations = {
      get: operationsGetMock,
    };
  }

  return {
    GoogleGenAI: FakeGoogleGenAI,
    DocumentState: {
      STATE_ACTIVE: 'STATE_ACTIVE',
      STATE_PENDING: 'STATE_PENDING',
      STATE_FAILED: 'STATE_FAILED',
    },
  };
});

async function loadModule() {
  return import('@/lib/server/file-search');
}

beforeEach(() => {
  vi.resetModules();
  listMock.mockReset();
  uploadMock.mockReset();
  operationsGetMock.mockReset();
  documentsGetMock.mockReset();

  process.env.GEMINI_API_KEY = 'test-key';
  process.env.GEMINI_FILE_SEARCH_STORE_DISPLAY_NAME = 'qa-testcases-store';

  listMock.mockResolvedValue({
    page: [{ name: 'fileSearchStores/store-1', displayName: 'qa-testcases-store' }],
    hasNextPage: () => false,
    nextPage: vi.fn(),
  });

  uploadMock.mockResolvedValue({ done: false });
  operationsGetMock.mockImplementation(async ({ operation }) => ({
    ...operation,
    done: true,
    response: { documentName: 'fileSearchStores/store-1/documents/doc-1' },
  }));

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
    expect(listMock).toHaveBeenCalledTimes(1);
  });

  it('throws when default store is missing', async () => {
    listMock.mockResolvedValue({
      page: [],
      hasNextPage: () => false,
      nextPage: vi.fn(),
    });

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
    expect(uploadMock).toHaveBeenCalledTimes(1);
    expect(documentsGetMock).toHaveBeenCalledTimes(2);
  });
});
