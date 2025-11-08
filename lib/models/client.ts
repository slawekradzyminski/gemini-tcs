import { z } from 'zod';
import type { PromptPresetId } from '@/lib/constants/prompt-presets';
import { PROMPT_PRESETS } from '@/lib/constants/prompt-presets';

const presetIds = new Set(PROMPT_PRESETS.map((preset) => preset.id));
const promptPresetIdSchema = z
  .string()
  .refine((value): value is PromptPresetId => presetIds.has(value as PromptPresetId), {
    message: 'Unsupported prompt preset selected',
  });

const uploadStatuses = ['pending', 'processing', 'ready', 'error'] as const;

export const UploadArtifactSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1),
  size: z.number().nonnegative(),
  type: z.string().default('application/octet-stream'),
  status: z.enum(uploadStatuses),
  error: z.string().optional(),
});

export type UploadArtifact = z.infer<typeof UploadArtifactSchema>;
export type UploadArtifactStatus = UploadArtifact['status'];

export const PromptDraftSchema = z.object({
  presetId: promptPresetIdSchema.optional(),
  instruction: z.string().min(1, 'Provide a prompt or choose a preset.'),
  followUpQuestions: z.array(z.string().min(1)).optional(),
});

export type PromptDraft = z.infer<typeof PromptDraftSchema>;

export const TestCaseCardSchema = z.object({
  id: z.string(),
  title: z.string(),
  priority: z.enum(['P0', 'P1', 'P2']),
  risk: z.enum(['Low', 'Medium', 'High']),
  steps: z.array(z.string().min(1)).min(1),
  expected: z.string().min(1),
  citations: z.array(z.string()).optional(),
});

export type TestCaseCard = z.infer<typeof TestCaseCardSchema>;

export const GenerateRequestSchema = z.object({
  prompt: PromptDraftSchema,
  uploads: UploadArtifactSchema.pick({
    id: true,
    name: true,
    status: true,
  })
    .array()
    .min(1, 'Attach at least one document to ground the response.')
    .refine(
      (items) => items.every((item) => item.status === 'ready'),
      'Only ready uploads can be used for generation.'
    ),
});

export type GenerateRequest = z.infer<typeof GenerateRequestSchema>;
