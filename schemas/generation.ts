import { z } from 'zod';
import { TestCaseCardSchema } from './client';

export const ModelResponseSchema = z.object({
  summary: z.string().min(40, 'Provide a concise feature summary.'),
  objectives: z.array(z.string().min(5)).min(3, 'Include at least three objectives.'),
  cards: TestCaseCardSchema.extend({ id: z.string().optional() })
    .array()
    .min(5, 'Return at least five cards.'),
});
