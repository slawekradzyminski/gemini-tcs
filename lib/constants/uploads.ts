export const MAX_FILE_BYTES = 20 * 1024 * 1024; // 20 MB
export const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
  'text/markdown',
  'application/json',
]);
export const ALLOWED_EXTENSIONS = new Set(['.pdf', '.doc', '.docx', '.md', '.txt', '.json']);
export const METADATA_FILE_NAME = 'metadata.json';
