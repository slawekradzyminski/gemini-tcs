import { describe, expect, it } from 'vitest';
import { PROMPT_PRESETS, getPromptPresetById } from '@/lib/constants/prompt-presets';

describe('prompt presets', () => {
  it('exposes smoke preset by default', () => {
    expect(PROMPT_PRESETS[0].id).toBe('smoke');
  });

  it('returns undefined for unknown preset id', () => {
    expect(getPromptPresetById('unknown' as never)).toBeUndefined();
  });
});
