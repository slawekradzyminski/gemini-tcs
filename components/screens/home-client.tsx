'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import {
  GenerateRequestSchema,
  type TestCaseCard,
  type UploadArtifact,
} from '@/lib/models/client';
import { UploadSurface } from '@/components/upload/upload-surface';
import { ResultsPlaceholder } from '@/components/results/results-placeholder';
import {
  FollowUpComposer,
  type ConversationTurn,
} from '@/components/follow-up/follow-up-composer';

const DEFAULT_PROMPT = `Generate every high-impact smoke, regression, and negative (wrong input, illegal actions, insufficient permissions, etc.) QA test case you believe matters for the uploaded documents based on the features to test details below. Call out any gaps the documentation might have.

Features to test details:
  -
  -`;

export function HomeClient() {
  const [instruction, setInstruction] = useState(DEFAULT_PROMPT);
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
  const [conversationHistory, setConversationHistory] = useState<ConversationTurn[]>([]);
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

  const handleGenerate = useCallback(async (options?: { instructionOverride?: string }) => {
    const instructionToUse = options?.instructionOverride ?? instruction;
    const payload = {
      prompt: { instruction: instructionToUse },
      uploads,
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
    let streamErrored = false;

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

      const reader = response.body.getReader();
      const textDecoder = new TextDecoder();
      let buffer = '';
      let doneStreaming = false;

      const handleEvent = (event: Record<string, unknown>) => {
        if (!event || typeof event !== 'object') return;
        switch (event.type) {
          case 'status':
            if (typeof event.message === 'string') {
              setStatusMessage(event.message);
            }
            break;
          case 'delta':
            if (typeof event.text === 'string') {
              setLivePreview((prev) => prev + event.text);
            }
            break;
          case 'plan':
            if (typeof event.summary === 'string') {
              setFeatureSummary(event.summary);
            }
            if (Array.isArray(event.objectives)) {
              setTestObjectives(
                event.objectives.filter((objective): objective is string => typeof objective === 'string')
              );
            }
            break;
          case 'card':
            if (typeof event.card === 'object' && event.card) {
              const card = event.card as TestCaseCard;
              setCards((previous) => {
                if (previous.some((existing) => existing.id === card.id)) {
                  return previous;
                }
                collectedCards.push(card);
                return [...previous, card];
              });
            }
            break;
          case 'error':
            if (typeof event.message === 'string') {
              setGenerationError(event.message);
            }
            streamErrored = true;
            doneStreaming = true;
            break;
          case 'done':
            setStatusMessage('Gemini response complete.');
            doneStreaming = true;
            break;
          default:
            break;
        }
      };

      while (!doneStreaming) {
        const { value, done } = await reader.read();
        if (done) {
          buffer += textDecoder.decode();
          break;
        }
        buffer += textDecoder.decode(value, { stream: true });
        let newlineIndex = buffer.indexOf('\n');
        while (newlineIndex >= 0) {
          const line = buffer.slice(0, newlineIndex).trim();
          buffer = buffer.slice(newlineIndex + 1);
          if (line.length > 0) {
            try {
              handleEvent(JSON.parse(line));
            } catch (error) {
              console.error('Failed to parse stream chunk', error);
            }
          }
          newlineIndex = buffer.indexOf('\n');
        }
      }

      if (buffer.trim().length > 0) {
        try {
          handleEvent(JSON.parse(buffer.trim()));
        } catch (error) {
          console.error('Failed to parse trailing stream buffer', error);
        }
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        setStatusMessage('Generation cancelled.');
        return;
      }
      setGenerationError(error instanceof Error ? error.message : 'Generation failed.');
    } finally {
      setIsGenerating(false);
      abortControllerRef.current = null;
      if (!streamErrored && collectedCards.length > 0) {
        const citationSet = new Set<string>();
        collectedCards.forEach((card) => {
          card.citations?.forEach((citation) => {
            if (citation) {
              citationSet.add(citation);
            }
          });
        });
        const turn: ConversationTurn = {
          id: typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
            ? crypto.randomUUID()
            : `turn-${Date.now()}`,
          prompt: instructionToUse,
          createdAt: new Date().toISOString(),
          citations: Array.from(citationSet),
        };
        setConversationHistory((previous) => [...previous, turn]);
      }
    }
  }, [instruction, uploads]);

  const handleFollowUpSubmit = useCallback(
    ({ instruction: followUpInstruction, citations }: { instruction: string; citations: string[] }) => {
      const trimmed = followUpInstruction.trim();
      if (trimmed.length === 0) {
        return;
      }
      const citationSuffix =
        citations.length > 0 ? `\nGround to: ${citations.join(', ')}` : '';
      const nextInstruction = `${trimmed}${citationSuffix}`;
      setInstruction(nextInstruction);
      void handleGenerate({ instructionOverride: nextInstruction });
    },
    [handleGenerate]
  );

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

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
          <button
            type="button"
            onClick={() => handleGenerate()}
            disabled={isGenerating}
            className="h-fit rounded-2xl bg-emerald-400/90 px-6 py-3 text-sm font-semibold text-slate-900 transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isGenerating ? 'Generating…' : 'Generate test cases'}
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

      <ResultsPlaceholder
        isGenerating={isGenerating}
        cards={cards}
        statusMessage={statusMessage}
        livePreview={livePreview}
        error={generationError}
        summary={featureSummary}
        objectives={testObjectives}
      />

      <FollowUpComposer
        history={conversationHistory}
        disabled={isGenerating || uploads.length === 0}
        onSubmit={handleFollowUpSubmit}
      />
    </div>
  );
}
