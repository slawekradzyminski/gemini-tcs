'use client';

import { useCallback, useState, useTransition } from 'react';
import type { ChangeEvent } from 'react';
import { nanoid } from 'nanoid';
import { PROMPT_PRESETS, getPromptPresetById } from '@/lib/constants/prompt-presets';
import {
  GenerateRequestSchema,
  type PromptPresetId,
  type TestCaseCard,
  type UploadArtifact,
} from '@/lib/models/client';
import { PromptPresetSelect } from '@/components/prompt/prompt-preset-select';
import { UploadSurface } from '@/components/upload/upload-surface';
import { ResultsPlaceholder } from '@/components/results/results-placeholder';

const DEFAULT_PRESET_ID = PROMPT_PRESETS[0].id;

export function HomeClient() {
  const [presetId, setPresetId] = useState(DEFAULT_PRESET_ID);
  const [instruction, setInstruction] = useState(
    getPromptPresetById(DEFAULT_PRESET_ID)?.defaultInstruction ?? ''
  );
  const [uploads, setUploads] = useState<UploadArtifact[]>([]);
  const [cards, setCards] = useState<TestCaseCard[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handlePresetChange = (nextPreset: PromptPresetId) => {
    setPresetId(nextPreset);
    const preset = getPromptPresetById(nextPreset);
    if (preset) {
      setInstruction((prev) => (prev.trim().length === 0 ? preset.defaultInstruction : prev));
    }
  };

  const handleInstructionChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
    setInstruction(event.target.value);
  };

  const handleFilesAdded = useCallback(
    async (files: File[]) => {
      if (files.length === 0) return;
      const payload = new FormData();
      files.forEach((file) => payload.append('files', file));

      setIsUploading(true);
      setUploadError(null);
      try {
        const response = await fetch('/api/uploads', {
          method: 'POST',
          body: payload,
        });
        const json = (await response.json().catch(() => ({}))) as {
          uploads?: UploadArtifact[];
          error?: string;
        };

        if (!response.ok) {
          throw new Error(json.error || 'Failed to upload documents.');
        }

        if (json.uploads) {
          setUploads((previous) => [...previous, ...json.uploads!]);
        }
      } catch (error) {
        setUploadError(error instanceof Error ? error.message : 'Upload failed.');
      } finally {
        setIsUploading(false);
      }
    },
    []
  );

  const handleGenerate = () => {
    startTransition(() => {
      const payload = {
        prompt: { presetId, instruction },
        uploads,
      };
      const validation = GenerateRequestSchema.safeParse(payload);
      if (!validation.success) {
        setFormError(validation.error.issues[0]?.message ?? 'Unable to validate payload');
        return;
      }
      setFormError(null);

      // Fake cards for now; the API route will stream live data later.
      const sampleCards = buildSampleCards(validation.data.prompt.instruction);
      setCards(sampleCards);
    });
  };

  return (
    <div className="space-y-8">
      <section className="rounded-2xl border border-white/10 bg-slate-900/60 p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-end">
          <div className="flex-1 space-y-4">
            <PromptPresetSelect value={presetId} onChange={handlePresetChange} />
            <label className="flex flex-col gap-2 text-sm text-slate-300">
              Prompt
              <textarea
                value={instruction}
                placeholder="Describe what you want Gemini to generate…"
                onChange={handleInstructionChange}
                rows={5}
                className="w-full rounded-2xl border border-white/10 bg-slate-950/60 px-4 py-3 text-base text-white outline-none focus:ring-2 focus:ring-emerald-400/40"
              />
            </label>
          </div>
          <button
            type="button"
            onClick={handleGenerate}
            className="h-fit rounded-2xl bg-emerald-400/90 px-6 py-3 text-sm font-semibold text-slate-900 transition hover:bg-emerald-300"
          >
            Preview request
          </button>
        </div>
        {formError && <p className="mt-4 text-sm text-rose-300">{formError}</p>}
      </section>

      <UploadSurface
        uploads={uploads}
        onFilesAdded={handleFilesAdded}
        isUploading={isUploading}
        error={uploadError}
      />

      <ResultsPlaceholder isGenerating={isPending} cards={cards} />
    </div>
  );
}

function buildSampleCards(instruction: string): TestCaseCard[] {
  const summary = instruction.slice(0, 60);
  return [
    {
      id: `card-${nanoid(6)}`,
      title: 'Happy path enrolment succeeds',
      priority: 'P0',
      risk: 'Low',
      steps: [
        'Navigate to the enrolment entry point.',
        'Provide minimal required metadata from uploaded specs.',
        'Submit and monitor downstream service callbacks.',
      ],
      expected: 'System acknowledges enrolment and references the latest requirement doc.',
      citations: ['requirements.pdf#page=4'],
    },
    {
      id: `card-${nanoid(6)}`,
      title: 'Validation blocks incomplete payloads',
      priority: 'P1',
      risk: 'Medium',
      steps: [
        'Attempt the core flow with missing fields called out in the prompt.',
        'Trigger validation without blur events.',
        'Retry once fields are complete.',
      ],
      expected: 'Inline errors cite the spec and prevent incomplete submissions.',
      citations: summary ? [`prompt:${summary}…`] : undefined,
    },
  ];
}
