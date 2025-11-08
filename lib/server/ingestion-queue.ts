import { prepareFileForIngestion } from '@/lib/doc-processing/prepare-upload';
import { uploadFileToDefaultStore } from '@/lib/server/file-search';
import {
  getStoredFilePath,
  readUploadLedger,
  updateUploadLedger,
  type UploadLedger,
} from '@/lib/server/uploads';
import {
  ingestionQueueStore,
  type PersistedQueueJob,
} from '@/lib/server/ingestion-queue-store';

const MAX_ATTEMPTS = 3;
const RETRY_BASE_DELAY_MS = 1000;
const RETRY_MAX_DELAY_MS = 15000;

let isProcessing = false;
let currentRun: Promise<void> | null = null;
let scheduledTimer: NodeJS.Timeout | null = null;

export async function enqueueIngestionJob(uploadId: string) {
  await ingestionQueueStore.enqueue(uploadId);
  scheduleProcessing();
}

function scheduleProcessing(delayMs = 0) {
  if (delayMs <= 0) {
    if (scheduledTimer) {
      clearTimeout(scheduledTimer);
      scheduledTimer = null;
    }
    void processQueue();
    return;
  }
  if (scheduledTimer) {
    clearTimeout(scheduledTimer);
  }
  scheduledTimer = setTimeout(() => {
    scheduledTimer = null;
    void processQueue();
  }, delayMs);
}

async function processQueue(): Promise<void> {
  if (isProcessing) {
    return currentRun ?? Promise.resolve();
  }
  isProcessing = true;
  currentRun = (async () => {
    try {
      while (true) {
        const job = await ingestionQueueStore.claimReadyJob();
        if (!job) {
          const waitMs = await ingestionQueueStore.msUntilNextJob();
          if (waitMs == null) {
            break;
          }
          scheduleProcessing(waitMs);
          break;
        }
        await handleJob(job);
      }
    } finally {
      isProcessing = false;
      currentRun = null;
    }
  })();
  await currentRun;
}

async function handleJob(job: PersistedQueueJob) {
  if (job.attempts > MAX_ATTEMPTS) {
    await ingestionQueueStore.clear(job.uploadId);
    await updateIngestionStatus(job.uploadId, {
      status: 'failed',
      error: 'Exceeded ingestion retry attempts.',
      attempts: job.attempts,
      lastErrorAt: new Date().toISOString(),
    });
    return;
  }

  try {
    await ingestUpload(job);
    await ingestionQueueStore.complete(job.uploadId);
  } catch (error) {
    console.error(`Failed to ingest upload ${job.uploadId}`, error);
    const message = error instanceof Error ? error.message : 'Unknown ingestion failure.';
    if (job.attempts >= MAX_ATTEMPTS) {
      await updateIngestionStatus(job.uploadId, {
        status: 'failed',
        error: message,
        attempts: job.attempts,
        lastErrorAt: new Date().toISOString(),
      });
      await ingestionQueueStore.clear(job.uploadId);
      return;
    }
    await updateIngestionStatus(job.uploadId, {
      status: 'processing',
      error: message,
      attempts: job.attempts,
      lastErrorAt: new Date().toISOString(),
    });
    const delayMs = computeBackoffMs(job.attempts);
    await ingestionQueueStore.scheduleRetry(job.uploadId, delayMs, message);
    scheduleProcessing(delayMs);
  }
}

async function ingestUpload(job: PersistedQueueJob) {
  const uploadId = job.uploadId;
  const ledger = await readUploadLedger(uploadId);
  if (ledger.ingestion.status === 'ready') {
    return;
  }

  await updateIngestionStatus(uploadId, {
    status: 'processing',
    error: undefined,
    attempts: job.attempts,
  });

  const prepared = await prepareFileForIngestion(getStoredFilePath(uploadId, ledger.storedFileName), {
    mimeType: ledger.mimeType,
    originalName: ledger.originalName,
    checksum: ledger.checksum,
    createdAt: ledger.createdAt,
  });

  try {
    const result = await uploadFileToDefaultStore({
      filePath: prepared.filePath,
      mimeType: prepared.mimeType,
      displayName: ledger.originalName,
      metadata: {
        upload_id: uploadId,
        checksum: ledger.checksum,
        ...(prepared.metadata ?? {}),
      },
    });

    await updateIngestionStatus(uploadId, {
      status: 'ready',
      documentName: result.documentName,
      documentDisplayName: result.documentDisplayName,
      fileSearchStoreName: result.fileSearchStoreName,
      error: undefined,
      attempts: job.attempts,
      lastSuccessAt: new Date().toISOString(),
    });
  } finally {
    if (prepared.cleanup) {
      await prepared.cleanup().catch(() => undefined);
    }
  }
}

type IngestionPatch = Pick<
  UploadLedger['ingestion'],
  'status' | 'error' | 'attempts' | 'lastErrorAt' | 'lastSuccessAt'
> &
  Partial<
    Omit<UploadLedger['ingestion'], 'status' | 'error' | 'attempts' | 'lastErrorAt' | 'lastSuccessAt'>
  >;

async function updateIngestionStatus(uploadId: string, patch: IngestionPatch) {
  return updateUploadLedger(uploadId, (previous) => ({
    ...previous,
    ingestion: {
      ...previous.ingestion,
      ...patch,
      status: patch.status,
      attempts: patch.attempts ?? previous.ingestion.attempts ?? 0,
      updatedAt: new Date().toISOString(),
    },
  }));
}

function computeBackoffMs(attempt: number) {
  const exponent = Math.max(0, attempt - 1);
  const delay = RETRY_BASE_DELAY_MS * Math.pow(2, exponent);
  return Math.min(RETRY_MAX_DELAY_MS, delay);
}

void ingestionQueueStore.ready().then(async () => {
  if (await ingestionQueueStore.hasJobs()) {
    scheduleProcessing();
  }
});
