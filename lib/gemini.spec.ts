import { describe, expect, it, beforeEach, vi } from 'vitest';

const listStoresMock = vi.fn();
const createStoreMock = vi.fn();
const deleteStoreMock = vi.fn();
const documentsListMock = vi.fn();
const documentsDeleteMock = vi.fn();
const uploadMock = vi.fn();
const operationsGetMock = vi.fn();

vi.mock('@/lib/utils/sleep', () => ({
  sleep: () => Promise.resolve(),
}));

vi.mock('@google/genai', () => {
  class FakeGoogleGenAI {
    fileSearchStores = {
      list: (...args: unknown[]) => listStoresMock(...args),
      create: (...args: unknown[]) => createStoreMock(...args),
      delete: (...args: unknown[]) => deleteStoreMock(...args),
      uploadToFileSearchStore: (...args: unknown[]) => uploadMock(...args),
      documents: {
        list: (...args: unknown[]) => documentsListMock(...args),
        delete: (...args: unknown[]) => documentsDeleteMock(...args),
      },
    };

    operations = {
      get: (...args: unknown[]) => operationsGetMock(...args),
    };
  }

  return {
    GoogleGenAI: FakeGoogleGenAI,
  };
});

const buildPager = <T>(pages: T[][]) => {
  let index = 0;
  return {
    page: pages[0],
    hasNextPage: () => index < pages.length - 1,
    nextPage: vi.fn(async () => {
      if (index >= pages.length - 1) {
        throw new Error('No more pages');
      }
      index += 1;
      return pages[index];
    }),
  };
};

async function loadModule() {
  return import('@/lib/gemini');
}

beforeEach(() => {
  vi.resetModules();
  listStoresMock.mockReset();
  createStoreMock.mockReset();
  deleteStoreMock.mockReset();
  documentsListMock.mockReset();
  documentsDeleteMock.mockReset();
  uploadMock.mockReset();
  operationsGetMock.mockReset();
  operationsGetMock.mockImplementation(async ({ operation }) => operation);
  process.env.GEMINI_API_KEY = 'test-key';
});

describe('gemini client helpers', () => {
  it('reuses a single GoogleGenAI instance', async () => {
    const { getGeminiClient } = await loadModule();

    const first = getGeminiClient();
    const second = getGeminiClient();

    expect(first).toBe(second);
  });

  it('lists all file search stores across pages', async () => {
    const pager = buildPager([
      [
        { name: 'fileSearchStores/store-1', displayName: 'Store 1' },
        { name: 'fileSearchStores/store-2', displayName: 'Store 2' },
      ],
      [{ name: 'fileSearchStores/store-3', displayName: 'Store 3' }],
    ]);
    listStoresMock.mockResolvedValue(pager);

    const { listFileSearchStores } = await loadModule();
    const stores = await listFileSearchStores({ pageSize: 2 });

    expect(listStoresMock).toHaveBeenCalledWith({ config: { pageSize: 2 } });
    expect(stores.map((store) => store.displayName)).toEqual(['Store 1', 'Store 2', 'Store 3']);
  });

  it('waits for long-running operations to complete', async () => {
    const { waitForOperation } = await loadModule();
    operationsGetMock.mockResolvedValueOnce({
      name: 'operations/1',
      done: true,
      response: { documentName: 'fileSearchStores/store/documents/doc-1' },
    });

    const result = await waitForOperation({ name: 'operations/1', done: false } as any, {
      timeoutMs: 200,
      pollIntervalMs: 10,
    });

    expect(result.done).toBe(true);
    expect(result.response).toMatchObject({ documentName: 'fileSearchStores/store/documents/doc-1' });
    expect(operationsGetMock).toHaveBeenCalledTimes(1);
  });
});
