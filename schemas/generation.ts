import { z } from 'zod';
import { TestCaseCardSchema } from './client';

export const ModelResponseSchema = z.object({
  cards: TestCaseCardSchema.extend({ id: z.string().optional() }).array(),
});
