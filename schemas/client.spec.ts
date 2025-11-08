import { describe, expect, it } from 'vitest';
import { GenerateRequestSchema } from '@/schemas/client';

const prompt = { instruction: 'Generate regression suite' };

const readyUpload = {
  id: '123e4567-e89b-12d3-a456-426614174000',
  name: 'requirements.pdf',
  status: 'ready' as const,
};

describe('GenerateRequestSchema', () => {
  it('allows prompt-only generation when no uploads are supplied', () => {
    const result = GenerateRequestSchema.safeParse({ prompt, uploads: [] });
    expect(result.success).toBe(true);
  });

  it('rejects uploads that are not ingestion ready', () => {
    const result = GenerateRequestSchema.safeParse({
      prompt,
      uploads: [{ ...readyUpload, status: 'pending' as const }],
    });

    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toBe('Only ready uploads can be used for generation.');
  });
});
