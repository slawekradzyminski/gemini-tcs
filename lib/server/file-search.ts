import {
  GoogleGenAI,
  DocumentState,
  type CustomMetadata,
  type UploadToFileSearchStoreOperation,
} from '@google/genai';
import { serverEnv } from '@/lib/env/server';
import { sleep } from '@/lib/utils/sleep';
import type { UploadParams } from '@/types/file-search';
import { FILE_SEARCH_UPLOAD_TIMEOUT_MS, FILE_SEARCH_POLL_INTERVAL_MS } from '@/lib/constants/file-search';
import { recordStoreEvent } from '@/lib/server/observability';

let client: GoogleGenAI | null = null;
let cachedStoreName: string | null = null;

export const getGeminiClient = () => {
  if (!serverEnv.GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY is not configured. Run scripts/validate-env.js.');
  }
  if (!client) {
    client = new GoogleGenAI({ apiKey: serverEnv.GEMINI_API_KEY });
  }
  return client;
};

export const getDefaultFileSearchStoreName = async (): Promise<string> => {
  if (cachedStoreName) {
    return cachedStoreName;
  }
  const displayName = serverEnv.GEMINI_FILE_SEARCH_STORE_DISPLAY_NAME;
  if (!displayName) {
    throw new Error('GEMINI_FILE_SEARCH_STORE_DISPLAY_NAME is not configured.');
  }

  const ai = getGeminiClient();
  const pager = await ai.fileSearchStores.list({ config: { pageSize: 20 } });
  let page = pager.page ?? [];

  while (true) {
    const match = page.find((store) => store.displayName === displayName && store.name);
    if (match?.name) {
      cachedStoreName = match.name;
      return cachedStoreName;
    }
    if (!pager.hasNextPage()) {
      break;
    }
    page = await pager.nextPage();
  }

  throw new Error(
    `No File Search store found with display name "${displayName}". Run scripts/file-search-store.js ensure.`
  );
};

export const uploadFileToDefaultStore = async (params: UploadParams) => {
  const storeName = await getDefaultFileSearchStoreName();
  const traceId = resolveStoreTraceId(params);
  const documentName = await uploadFileToStore(storeName, params, traceId);
  return {
    documentName,
    fileSearchStoreName: storeName,
    documentDisplayName: params.displayName,
  };
};

const uploadFileToStore = async (storeName: string, params: UploadParams, traceId?: string): Promise<string> => {
  const ai = getGeminiClient();
  if (traceId) {
    recordStoreEvent({
      type: 'store.upload.started',
      traceId,
      payload: {
        storeName,
        documentDisplayName: params.displayName,
        filePath: params.filePath,
        mimeType: params.mimeType,
        metadata: params.metadata,
      },
    });
  }

  let documentName: string;
  try {
    const operation = await ai.fileSearchStores.uploadToFileSearchStore({
      fileSearchStoreName: storeName,
      file: params.filePath,
      config: {
        mimeType: params.mimeType,
        displayName: params.displayName,
        customMetadata: toCustomMetadata(params.metadata),
      },
    });
    documentName = await waitForUploadOperation(operation);
    if (traceId) {
      recordStoreEvent({
        type: 'store.upload.completed',
        traceId,
        payload: {
          storeName,
          documentDisplayName: params.displayName,
          documentName,
        },
      });
    }
  } catch (error) {
    if (traceId) {
      recordStoreEvent({
        type: 'store.upload.failed',
        traceId,
        payload: {
          storeName,
          documentDisplayName: params.displayName,
          stage: 'upload',
          message: error instanceof Error ? error.message : 'File Search upload failed.',
        },
      });
    }
    throw error;
  }

  try {
    await waitForDocumentActive(documentName);
  } catch (error) {
    if (traceId) {
      recordStoreEvent({
        type: 'store.document.failed',
        traceId,
        payload: {
          storeName,
          documentDisplayName: params.displayName,
          documentName,
          stage: 'activation',
          message: error instanceof Error ? error.message : 'File Search document activation failed.',
        },
      });
    }
    throw error;
  }

  if (traceId) {
    recordStoreEvent({
      type: 'store.document.ready',
      traceId,
      payload: {
        storeName,
        documentDisplayName: params.displayName,
        documentName,
      },
    });
  }

  return documentName;
};

const waitForUploadOperation = async (operation: UploadToFileSearchStoreOperation) => {
  const ai = getGeminiClient();
  const startedAt = Date.now();
  let current = operation;

  while (!current.done) {
    if (Date.now() - startedAt > FILE_SEARCH_UPLOAD_TIMEOUT_MS) {
      throw new Error('Timed out waiting for File Search upload operation.');
    }
    await sleep(FILE_SEARCH_POLL_INTERVAL_MS);
    current = (await ai.operations.get({ operation: current })) as UploadToFileSearchStoreOperation;
  }

  if (current.error) {
    throw new Error(`File Search upload failed: ${JSON.stringify(current.error)}`);
  }

  const documentName = current.response?.documentName;
  if (!documentName) {
    throw new Error('File Search upload did not return a document name.');
  }
  return documentName;
};

const waitForDocumentActive = async (documentName: string) => {
  const ai = getGeminiClient();
  const startedAt = Date.now();

  while (true) {
    const document = await ai.fileSearchStores.documents.get({ name: documentName });
    if (document.state === DocumentState.STATE_ACTIVE) {
      return document;
    }
    if (document.state === DocumentState.STATE_FAILED) {
      throw new Error(`Document ${documentName} failed to index.`);
    }
    if (Date.now() - startedAt > FILE_SEARCH_UPLOAD_TIMEOUT_MS) {
      throw new Error(`Timed out waiting for document ${documentName} to become active.`);
    }
    await sleep(FILE_SEARCH_POLL_INTERVAL_MS);
  }
};

const toCustomMetadata = (metadata?: Record<string, string | number>): CustomMetadata[] | undefined => {
  if (!metadata) {
    return undefined;
  }
  return Object.entries(metadata).map(([key, value]) => {
    if (typeof value === 'number') {
      return { key, numericValue: value } satisfies CustomMetadata;
    }
    return { key, stringValue: String(value) } satisfies CustomMetadata;
  });
}

const resolveStoreTraceId = (params: UploadParams) => {
  if (params.traceId) {
    return params.traceId;
  }
  const metadataTrace = params.metadata?.trace_id;
  if (metadataTrace != null) {
    return String(metadataTrace);
  }
  return undefined;
};
