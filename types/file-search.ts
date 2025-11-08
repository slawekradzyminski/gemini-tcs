export type UploadParams = {
  filePath: string;
  mimeType: string;
  displayName: string;
  metadata?: Record<string, string | number>;
  traceId?: string;
};
