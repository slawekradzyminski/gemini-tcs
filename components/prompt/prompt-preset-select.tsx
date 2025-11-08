'use client';

import type { ChangeEvent } from 'react';
import { PROMPT_PRESETS, type PromptPresetId } from '@/lib/constants/prompt-presets';
import { cn } from '@/lib/utils/cn';

type PromptPresetSelectProps = {
  value: PromptPresetId;
  onChange: (next: PromptPresetId) => void;
};

export function PromptPresetSelect({ value, onChange }: PromptPresetSelectProps) {
  const handleChange = (event: ChangeEvent<HTMLSelectElement>) => {
    onChange(event.target.value as PromptPresetId);
  };

  return (
    <label className="flex flex-col gap-2 text-sm text-slate-300">
      Preset
      <select
        value={value}
        onChange={handleChange}
        className={cn(
          'rounded-xl border border-white/10 bg-slate-900/60 px-4 py-2 text-base text-white',
          'outline-none transition focus:ring-2 focus:ring-emerald-400/50'
        )}
      >
        {PROMPT_PRESETS.map((preset) => (
          <option value={preset.id} key={preset.id}>
            {preset.label} — {preset.description}
          </option>
        ))}
      </select>
    </label>
  );
}
