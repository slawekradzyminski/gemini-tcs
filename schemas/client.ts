import { z } from 'zod';
import { DEFAULT_GENERATION_MODEL, GENERATION_MODEL_IDS } from '@/lib/constants/generation';

const uploadStatuses = ['pending', 'processing', 'ready', 'error'] as const;

export const UploadArtifactSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1),
  size: z.number().nonnegative(),
  type: z.string().default('application/octet-stream'),
  status: z.enum(uploadStatuses),
  error: z.string().optional(),
});

export const PromptDraftSchema = z.object({
  instruction: z.string().min(1, 'Provide a prompt for Gemini.'),
  followUpQuestions: z.array(z.string().min(1)).optional(),
});

export const TestCaseCardSchema = z.object({
  id: z.string(),
  title: z.string(),
  priority: z.enum(['P0', 'P1', 'P2']),
  risk: z.enum(['Low', 'Medium', 'High']),
  steps: z.array(z.string().min(1)).min(1),
  expected: z.string().min(1),
  citations: z.array(z.string()).optional(),
});

export const GenerateRequestSchema = z.object({
  model: z.enum(GENERATION_MODEL_IDS).default(DEFAULT_GENERATION_MODEL),
  prompt: PromptDraftSchema,
  uploads: UploadArtifactSchema.pick({
    id: true,
    name: true,
    status: true,
  })
    .array()
    .refine(
      (items) => items.every((item) => item.status === 'ready'),
      'Only ready uploads can be used for generation.'
    ),
});
