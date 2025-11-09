'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import {
  GenerateRequestSchema,
  type TestCaseCard,
  type UploadArtifact,
} from '@/lib/models/client';
import { UploadSurface } from '@/components/upload/upload-surface';
import { ResultsPlaceholder } from '@/components/results/results-placeholder';
import { DEFAULT_TEST_GENERATION_PROMPT } from '@/lib/constants/prompt';
import { DEFAULT_GENERATION_MODEL, GENERATION_MODELS } from '@/lib/constants/generation';
import { handleGenerationStream } from '@/lib/client/generation-stream';
import type { GenerationModelId } from '@/types/generation';

export function HomeClient() {
  const [instruction, setInstruction] = useState(DEFAULT_TEST_GENERATION_PROMPT);
  const [model, setModel] = useState<GenerationModelId>(DEFAULT_GENERATION_MODEL);
  const selectedModel = GENERATION_MODELS.find((option) => option.id === model) ?? GENERATION_MODELS[0];
  const [uploads, setUploads] = useState<UploadArtifact[]>([]);
  const [cards, setCards] = useState<TestCaseCard[]>([]);
  const [featureSummary, setFeatureSummary] = useState<string | null>(null);
  const [testObjectives, setTestObjectives] = useState<string[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [livePreview, setLivePreview] = useState('');
  const abortControllerRef = useRef<AbortController | null>(null);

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
          setUploads((previous) => {
            const next = [...previous];
            json.uploads!.forEach((upload) => {
              const index = next.findIndex((item) => item.id === upload.id);
              if (index >= 0) {
                next[index] = upload;
              } else {
                next.push(upload);
              }
            });
            return next;
          });
        }
      } catch (error) {
        setUploadError(error instanceof Error ? error.message : 'Upload failed.');
      } finally {
        setIsUploading(false);
      }
    },
    []
  );

  const handleRemoveUpload = useCallback((uploadId: string) => {
    setUploads((previous) => previous.filter((upload) => upload.id !== uploadId));
  }, []);

  const handleGenerate = useCallback(async (options?: { instructionOverride?: string }) => {
    const instructionToUse = options?.instructionOverride ?? instruction;
    const payload = {
      prompt: { instruction: instructionToUse },
      uploads,
      model,
    };
    const validation = GenerateRequestSchema.safeParse(payload);
    if (!validation.success) {
      setFormError(validation.error.issues[0]?.message ?? 'Unable to validate payload');
      return;
    }
    setFormError(null);

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setCards([]);
    setFeatureSummary(null);
    setTestObjectives([]);
    setStatusMessage('Preparing request…');
    setGenerationError(null);
    setLivePreview('');
    setIsGenerating(true);

    const collectedCards: TestCaseCard[] = [];

    let _streamErrored = false;
    try {
      const response = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...validation.data,
          prompt: { ...validation.data.prompt, instruction: instructionToUse },
        }),
        signal: controller.signal,
      });

      if (!response.ok || !response.body) {
        const json = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(json.error || 'Failed to generate test cases.');
      }

      const streamResult = await handleGenerationStream({
        stream: response.body,
        handlers: {
          onStatus: (message) => setStatusMessage(message),
          onDelta: (text) => setLivePreview((prev) => prev + text),
          onPlan: (summary, objectives) => {
            setFeatureSummary(summary ?? null);
            setTestObjectives(objectives);
          },
          onCard: (card) => {
            setCards((previous) => {
              if (previous.some((existing) => existing.id === card.id)) {
                return previous;
              }
              collectedCards.push(card);
              return [...previous, card];
            });
          },
          onError: (message) => setGenerationError(message ?? 'Generation failed.'),
          onDone: () => setStatusMessage('Gemini response complete.'),
          onMalformedChunk: (chunk, error) => {
            console.error('Failed to parse stream chunk', error, chunk);
          },
        },
      });
      _streamErrored = streamResult.streamErrored;
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        setStatusMessage('Generation cancelled.');
        return;
      }
      setGenerationError(error instanceof Error ? error.message : 'Generation failed.');
    } finally {
      setIsGenerating(false);
      abortControllerRef.current = null;
    }
  }, [instruction, uploads, model]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const trimmedInstruction = instruction.trim();
  const hasBlockingUploads = uploads.some((upload) => upload.status !== 'ready');
  const generationDisabledReason = useMemo(() => {
    if (isGenerating) {
      return null;
    }
    if (isUploading) {
      return 'Finish uploads before generating.';
    }
    if (hasBlockingUploads) {
      return 'Wait for File Search ingestion to finish.';
    }
    if (trimmedInstruction.length === 0) {
      return 'Provide a prompt before generating.';
    }
    return null;
  }, [isGenerating, isUploading, hasBlockingUploads, trimmedInstruction]);
  const disableGenerateCta =
    isGenerating || isUploading || hasBlockingUploads || trimmedInstruction.length === 0;

  return (
    <div className="space-y-8">
      <section className="rounded-2xl border border-white/10 bg-slate-900/60 p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-end">
          <div className="flex-1 space-y-4">
            <label className="flex flex-col gap-2 text-sm text-slate-300">
              Prompt
              <textarea
                value={instruction}
                placeholder="Describe what you want Gemini to generate…"
                onChange={handleInstructionChange}
                rows={12}
                className="w-full min-h-[260px] rounded-2xl border border-white/10 bg-slate-950/60 px-4 py-3 text-base text-white outline-none focus:ring-2 focus:ring-emerald-400/40"
              />
            </label>
          </div>
          <div className="flex flex-col gap-3">
            <label className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              Model
              <select
                value={model}
                onChange={(event) => setModel(event.target.value as GenerationModelId)}
                className="mt-1 w-48 rounded-2xl border border-white/10 bg-slate-950/60 px-3 py-2 text-sm text-white"
              >
                {GENERATION_MODELS.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
              <span className="mt-1 block text-[11px] font-normal text-slate-500">
                {selectedModel.description}
              </span>
            </label>
            <div>
              <button
                type="button"
                onClick={() => handleGenerate()}
                disabled={disableGenerateCta}
                className="h-fit rounded-2xl bg-emerald-400/90 px-6 py-3 text-sm font-semibold text-slate-900 transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isGenerating ? 'Generating…' : 'Generate test cases'}
              </button>
              {generationDisabledReason && (
                <p className="mt-2 text-xs text-amber-200">{generationDisabledReason}</p>
              )}
            </div>
          </div>
        </div>
        {formError && <p className="mt-4 text-sm text-rose-300">{formError}</p>}
      </section>

      <UploadSurface
        uploads={uploads}
        onFilesAdded={handleFilesAdded}
        onUploadRemoved={handleRemoveUpload}
        isUploading={isUploading}
        error={uploadError}
      />

      <ResultsPlaceholder
        isGenerating={isGenerating}
        cards={cards}
        statusMessage={statusMessage}
        livePreview={livePreview}
        error={generationError}
        summary={featureSummary}
        objectives={testObjectives}
      />

    </div>
  );
}
