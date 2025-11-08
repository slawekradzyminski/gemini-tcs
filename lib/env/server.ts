import { z } from 'zod';

const serverEnvSchema = z.object({
  TMP_DIR: z.string().min(1, 'TMP_DIR env var is missing.'),
  GEMINI_FILE_SEARCH_STORE_DISPLAY_NAME: z.string().optional(),
  GEMINI_API_KEY: z.string().optional(),
  UPLOAD_BUCKET: z.string().optional(),
});

export const serverEnv = serverEnvSchema.parse({
  TMP_DIR: process.env.TMP_DIR,
  GEMINI_FILE_SEARCH_STORE_DISPLAY_NAME: process.env.GEMINI_FILE_SEARCH_STORE_DISPLAY_NAME,
  GEMINI_API_KEY: process.env.GEMINI_API_KEY,
  UPLOAD_BUCKET: process.env.UPLOAD_BUCKET,
});

export type ServerEnv = typeof serverEnv;
