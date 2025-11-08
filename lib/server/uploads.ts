import crypto from 'node:crypto';
import path from 'node:path';
import { promises as fs } from 'node:fs';
import { serverEnv } from '@/lib/env/server';

const MAX_FILE_BYTES = 20 * 1024 * 1024; // 20 MB
const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
  'text/markdown',
]);
const ALLOWED_EXTENSIONS = new Set(['.pdf', '.doc', '.docx', '.md', '.txt']);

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

type SavedUpload = {
  id: string;
  name: string;
  size: number;
  type: string;
  status: 'ready';
};

export async function saveUpload(file: File): Promise<SavedUpload> {
  validateFile(file);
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
    originalName: file.name,
    storedFileName,
    mimeType: file.type || 'application/octet-stream',
    size: file.size,
    checksum,
    createdAt: new Date().toISOString(),
  });

  return {
    id: uploadId,
    name: file.name,
    size: file.size,
    type: file.type || 'application/octet-stream',
    status: 'ready',
  };
}

function validateFile(file: File) {
  if (!(file instanceof File)) {
    throw new UploadError('Invalid file payload.');
  }
  if (file.size === 0) {
    throw new UploadError('Skip empty files.');
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new UploadError('Files must be 20MB or smaller.', 413);
  }
  const mimeType = file.type || '';
  const extension = path.extname(file.name).toLowerCase();
  if (mimeType && !ALLOWED_MIME_TYPES.has(mimeType) && !ALLOWED_EXTENSIONS.has(extension)) {
    throw new UploadError('Unsupported file type. Upload PDF, DOCX, Markdown, or text.');
  }
}

function sanitizeFileName(name: string) {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120) || 'upload.bin';
}

async function writeMetadata(uploadDir: string, metadata: Record<string, unknown>) {
  const metadataPath = path.join(uploadDir, 'metadata.json');
  await fs.writeFile(metadataPath, JSON.stringify(metadata, null, 2), 'utf8');
}
