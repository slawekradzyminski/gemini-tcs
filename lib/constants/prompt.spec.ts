import { describe, expect, it } from 'vitest';
import { DEFAULT_TEST_GENERATION_PROMPT } from '@/lib/constants/prompt';

describe('DEFAULT_TEST_GENERATION_PROMPT', () => {
  it('encourages comprehensive QA coverage', () => {
    // given
    // when
    const prompt = DEFAULT_TEST_GENERATION_PROMPT;
    // then
    expect(prompt).toContain('high-impact smoke');
    expect(prompt).toContain('negative (wrong input');
  });

  it('preserves placeholder bullets for feature details', () => {
    // given
    // when
    const prompt = DEFAULT_TEST_GENERATION_PROMPT;
    // then
    expect(prompt.trim().endsWith('-')).toBe(true);
    expect(prompt.split('\n')).toContain('  -');
  });
});
