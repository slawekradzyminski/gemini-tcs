import { prepareFileForIngestion } from '@/lib/doc-processing/prepare-upload';
import { uploadFileToDefaultStore } from '@/lib/server/file-search';
import {
  getStoredFilePath,
  readUploadLedger,
  updateUploadLedger,
  type UploadLedger,
} from '@/lib/server/uploads';

const processingQueue = new Set<string>();
let isProcessing = false;
let currentRun: Promise<void> | null = null;

export function enqueueIngestionJob(uploadId: string) {
  if (!processingQueue.has(uploadId)) {
    processingQueue.add(uploadId);
  }
  return processQueue();
}

async function processQueue(): Promise<void> {
  if (isProcessing) {
    return currentRun ?? Promise.resolve();
  }
  isProcessing = true;
  currentRun = (async () => {
    try {
      while (processingQueue.size > 0) {
        const [next] = processingQueue;
        if (!next) break;
        processingQueue.delete(next);
        try {
          await ingestUpload(next);
        } catch (error) {
          console.error(`Failed to ingest upload ${next}`, error);
        }
      }
    } finally {
      isProcessing = false;
      currentRun = null;
    }
  })();
  await currentRun;
}

async function ingestUpload(uploadId: string) {
  const ledger = await readUploadLedger(uploadId);
  if (ledger.ingestion.status === 'ready') {
    return;
  }

  await updateIngestionStatus(uploadId, { status: 'processing', error: undefined });

  const prepared = await prepareFileForIngestion(
    getStoredFilePath(uploadId, ledger.storedFileName),
    ledger.mimeType
  );

  try {
    const result = await uploadFileToDefaultStore({
      filePath: prepared.filePath,
      mimeType: prepared.mimeType,
      displayName: ledger.originalName,
      metadata: {
        upload_id: uploadId,
        checksum: ledger.checksum,
      },
    });

    await updateIngestionStatus(uploadId, {
      status: 'ready',
      documentName: result.documentName,
      documentDisplayName: result.documentDisplayName,
      fileSearchStoreName: result.fileSearchStoreName,
      error: undefined,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown ingestion failure.';
    await updateIngestionStatus(uploadId, {
      status: 'failed',
      error: message,
    });
    throw error;
  } finally {
    if (prepared.cleanup) {
      await prepared.cleanup().catch(() => undefined);
    }
  }
}

type IngestionPatch = Pick<UploadLedger['ingestion'], 'status' | 'error'> &
  Partial<Omit<UploadLedger['ingestion'], 'status' | 'error'>>;

async function updateIngestionStatus(uploadId: string, patch: IngestionPatch) {
  return updateUploadLedger(uploadId, (previous) => ({
    ...previous,
    ingestion: {
      ...previous.ingestion,
      ...patch,
      status: patch.status,
      updatedAt: new Date().toISOString(),
    },
  }));
}
