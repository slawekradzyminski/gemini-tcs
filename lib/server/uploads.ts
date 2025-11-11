import crypto from 'node:crypto';
import path from 'node:path';
import { promises as fs, Dirent } from 'node:fs';
import { serverEnv } from '@/lib/env/server';
import { enqueueIngestionJob } from '@/lib/server/ingestion-queue';
import { sleep } from '@/lib/utils/sleep';
import {
  MAX_FILE_BYTES,
  MAX_PROJECT_FILE_SEARCH_BYTES,
  ALLOWED_MIME_TYPES,
  METADATA_FILE_NAME,
  EXTENSION_MIME_FALLBACKS,
  MIME_TYPE_ALIASES,
} from '@/lib/constants/uploads';

export const MAX_FILES_PER_REQUEST = 5;

export class UploadError extends Error {
  constructor(
    message: string,
    public statusCode: number = 400
  ) {
    super(message);
    this.name = 'UploadError';
  }
}

export type UploadIngestionStatus = 'pending' | 'processing' | 'ready' | 'failed';

export type UploadLedger = {
  uploadId: string;
  originalName: string;
  storedFileName: string;
  mimeType: string;
  size: number;
  checksum: string;
  createdAt: string;
  ingestion: {
    status: UploadIngestionStatus;
    attempts: number;
    updatedAt: string;
    lastSuccessAt?: string;
    lastErrorAt?: string;
    documentName?: string;
    documentDisplayName?: string;
    fileSearchStoreName?: string;
    error?: string;
  };
};

export type SavedUpload = {
  id: string;
  name: string;
  size: number;
  type: string;
  status: 'ready';
};

export async function saveUpload(file: File): Promise<SavedUpload> {
  const resolvedMime = resolveMimeType(file);
  validateFile(file, resolvedMime);
  await ensureProjectQuota(file.size);
  const fileArrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(fileArrayBuffer);
  const checksum = crypto.createHash('sha256').update(buffer).digest('hex');

  const uploadId = crypto.randomUUID();
  const uploadDir = path.join(serverEnv.TMP_DIR, uploadId);
  await fs.mkdir(uploadDir, { recursive: true });

  const safeName = sanitizeFileName(file.name);
  const storedFileName = `${Date.now()}-${safeName}`;
  const storedFilePath = path.join(uploadDir, storedFileName);

  await fs.writeFile(storedFilePath, buffer);
  await writeMetadata(uploadDir, {
    uploadId,
    originalName: file.name,
    storedFileName,
    mimeType: resolvedMime || 'application/octet-stream',
    size: file.size,
    checksum,
    createdAt: new Date().toISOString(),
    ingestion: {
      status: 'pending',
      attempts: 0,
      updatedAt: new Date().toISOString(),
    },
  });

  void enqueueIngestionJob(uploadId);

  return {
    id: uploadId,
    name: file.name,
    size: file.size,
    type: resolvedMime || 'application/octet-stream',
    status: 'ready',
  };
}

const validateFile = (file: File, mimeType: string) => {
  if (!(file instanceof File)) {
    throw new UploadError('Invalid file payload.');
  }
  if (file.size === 0) {
    throw new UploadError('Skip empty files.');
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new UploadError('Files must be 100MB or smaller.', 413);
  }
  if (mimeType) {
    const baseMimeType = mimeType.split(';')[0].trim();
    if (!ALLOWED_MIME_TYPES.has(baseMimeType)) {
      throw new UploadError('Unsupported file type. Refer to filesearch.md for supported formats.');
    }
  }
}

const resolveMimeType = (file: File) => {
  const normalizedMime = (file.type || '').split(';')[0].trim().toLowerCase();
  if (normalizedMime && normalizedMime !== 'application/octet-stream') {
    return MIME_TYPE_ALIASES.get(normalizedMime) || normalizedMime;
  }
  const extension = path.extname(file.name).toLowerCase();
  const fallback = EXTENSION_MIME_FALLBACKS.get(extension);
  if (fallback) {
    return fallback;
  }
  return normalizedMime;
}

const sanitizeFileName = (name: string) => {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120) || 'upload.bin';
}

const writeMetadata = async (uploadDir: string, metadata: UploadLedger) => {
  const metadataPath = path.join(uploadDir, METADATA_FILE_NAME);
  await fs.writeFile(metadataPath, JSON.stringify(metadata, null, 2), 'utf8');
}

const ensureProjectQuota = async (incomingBytes: number) => {
  const bytesInUse = await getProjectUploadBytes();
  if (bytesInUse + incomingBytes > MAX_PROJECT_FILE_SEARCH_BYTES) {
    throw new UploadError('Free tier File Search stores are capped at 1GB total. Remove older uploads before adding more.', 413);
  }
}

const getProjectUploadBytes = async (): Promise<number> => {
  let entries: Dirent[] = [];
  try {
    entries = await fs.readdir(serverEnv.TMP_DIR, { withFileTypes: true });
  } catch (error) {
    const err = error as NodeJS.ErrnoException;
    if (err?.code === 'ENOENT') {
      return 0;
    }
    throw error;
  }

  let total = 0;
  for (const entry of entries) {
    if (!entry.isDirectory()) {
      continue;
    }
    const metadataPath = path.join(serverEnv.TMP_DIR, entry.name, METADATA_FILE_NAME);
    try {
      const contents = await fs.readFile(metadataPath, 'utf8');
      const ledger = JSON.parse(contents) as Partial<UploadLedger>;
      if (typeof ledger.size === 'number' && Number.isFinite(ledger.size)) {
        total += ledger.size;
      }
    } catch (error) {
      const err = error as NodeJS.ErrnoException;
      if (err?.code === 'ENOENT') {
        continue;
      }
    }
  }
  return total;
}

export async function readUploadLedger(uploadId: string): Promise<UploadLedger> {
  const uploadDir = getUploadDir(uploadId);
  const metadataPath = path.join(uploadDir, METADATA_FILE_NAME);
  const contents = await fs.readFile(metadataPath, 'utf8');
  const ledger = JSON.parse(contents) as UploadLedger;
  if (typeof ledger.ingestion.attempts !== 'number') {
    ledger.ingestion.attempts = 0;
  }
  return ledger;
}

export async function updateUploadLedger(
  uploadId: string,
  mutate: (previous: UploadLedger) => UploadLedger
): Promise<UploadLedger> {
  const uploadDir = getUploadDir(uploadId);
  const metadata = await readUploadLedger(uploadId);
  const next = mutate(metadata);
  await writeMetadata(uploadDir, next);
  return next;
}

export function getUploadDir(uploadId: string) {
  return path.join(serverEnv.TMP_DIR, uploadId);
}

export function getStoredFilePath(uploadId: string, storedFileName: string) {
  return path.join(getUploadDir(uploadId), storedFileName);
}

type WaitForIngestionOptions = {
  timeoutMs?: number;
  pollIntervalMs?: number;
};

export async function waitForIngestionReady(
  uploadId: string,
  options: WaitForIngestionOptions = {}
): Promise<UploadLedger> {
  const timeoutMs = options.timeoutMs ?? 2 * 60 * 1000;
  const pollIntervalMs = options.pollIntervalMs ?? 1500;
  const startedAt = Date.now();

  while (true) {
    const ledger = await readUploadLedger(uploadId);
    if (ledger.ingestion.status === 'ready') {
      return ledger;
    }
    if (ledger.ingestion.status === 'failed') {
      throw new UploadError(ledger.ingestion.error || 'Upload failed during ingestion.');
    }
    if (Date.now() - startedAt > timeoutMs) {
      throw new UploadError('Timed out waiting for uploads to ingest.', 504);
    }
    await sleep(pollIntervalMs);
  }
}
