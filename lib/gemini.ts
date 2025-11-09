import {
  GoogleGenAI,
  type FileSearchStore,
  type Document,
  type ListFileSearchStoresConfig,
  type ListDocumentsConfig,
  type DeleteFileSearchStoreConfig,
  type DeleteDocumentConfig,
  type UploadToFileSearchStoreParameters,
  type CreateFileSearchStoreConfig,
  type Operation,
  type Pager,
} from '@google/genai';
import { serverEnv } from '@/lib/env/server';
import { FILE_SEARCH_POLL_INTERVAL_MS, FILE_SEARCH_UPLOAD_TIMEOUT_MS } from '@/lib/constants/file-search';
import { sleep } from '@/lib/utils/sleep';

let client: GoogleGenAI | null = null;

export const getGeminiClient = () => {
  if (!serverEnv.GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY is not configured. Run scripts/validate-env.js.');
  }
  if (!client) {
    client = new GoogleGenAI({ apiKey: serverEnv.GEMINI_API_KEY });
  }
  return client;
};

export const uploadToFileSearchStore = (params: UploadToFileSearchStoreParameters) => {
  const ai = getGeminiClient();
  return ai.fileSearchStores.uploadToFileSearchStore(params);
};

export const listFileSearchStores = async (config?: ListFileSearchStoresConfig): Promise<FileSearchStore[]> => {
  const ai = getGeminiClient();
  const pager = await ai.fileSearchStores.list({ config });
  return collectPagerItems(pager);
};

export const createFileSearchStore = async (
  displayName: string,
  config?: Omit<CreateFileSearchStoreConfig, 'displayName'>
) => {
  if (!displayName) {
    throw new Error('Display name is required to create a File Search store.');
  }
  const ai = getGeminiClient();
  return ai.fileSearchStores.create({
    config: {
      ...config,
      displayName,
    },
  });
};

export const deleteFileSearchStore = async (name: string, config?: DeleteFileSearchStoreConfig) => {
  if (!name) {
    throw new Error('File Search store name is required.');
  }
  const ai = getGeminiClient();
  await ai.fileSearchStores.delete({ name, config });
};

export const listStoreDocuments = async (storeName: string, config?: ListDocumentsConfig): Promise<Document[]> => {
  if (!storeName) {
    throw new Error('File Search store name is required to list documents.');
  }
  const ai = getGeminiClient();
  const pager = await ai.fileSearchStores.documents.list({ parent: storeName, config });
  return collectPagerItems(pager);
};

export const deleteStoreDocument = async (documentName: string, config?: DeleteDocumentConfig) => {
  if (!documentName) {
    throw new Error('Document name is required.');
  }
  const ai = getGeminiClient();
  await ai.fileSearchStores.documents.delete({ name: documentName, config });
};

type OperationPollOptions = {
  timeoutMs?: number;
  pollIntervalMs?: number;
  timeoutMessage?: string;
};

export const waitForOperation = async <TOperation extends Operation<unknown>>(
  operation: TOperation,
  options: OperationPollOptions = {}
): Promise<TOperation> => {
  const timeoutMs = options.timeoutMs ?? FILE_SEARCH_UPLOAD_TIMEOUT_MS;
  const pollIntervalMs = options.pollIntervalMs ?? FILE_SEARCH_POLL_INTERVAL_MS;
  const ai = getGeminiClient();
  const startedAt = Date.now();
  let current = operation;

  while (!current.done) {
    if (Date.now() - startedAt > timeoutMs) {
      throw new Error(options.timeoutMessage ?? 'Timed out waiting for Gemini operation.');
    }
    await sleep(pollIntervalMs);
    current = (await ai.operations.get({ operation: current })) as TOperation;
  }

  if (current.error) {
    throw new Error(`Gemini operation failed: ${JSON.stringify(current.error)}`);
  }

  return current;
};

const collectPagerItems = async <T>(pager: Pager<T>) => {
  const items = [...(pager.page ?? [])];
  while (pager.hasNextPage()) {
    const next = await pager.nextPage();
    items.push(...next);
  }
  return items;
};
