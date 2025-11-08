import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { GenerateRequestSchema } from '@/lib/models/client';
import { getPromptPresetById } from '@/lib/constants/prompt-presets';
import {
  parseCardsFromResponse,
  streamTestCaseGeneration,
  summarizeUploadsForPrompt,
} from '@/lib/server/generation';
import { waitForIngestionReady } from '@/lib/server/uploads';

const encoder = new TextEncoder();

export const runtime = 'nodejs';

export async function POST(request: Request) {
  const json = await request.json().catch(() => null);
  const validation = GenerateRequestSchema.safeParse(json);

  if (!validation.success) {
    const message = validation.error.issues[0]?.message ?? 'Invalid payload.';
    return NextResponse.json({ error: message }, { status: 400 });
  }

  const payload = validation.data;
  const traceId = crypto.randomUUID();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const push = (data: Record<string, unknown>) => {
        controller.enqueue(encoder.encode(`${JSON.stringify({ traceId, ...data })}\n`));
      };

      try {
        push({ type: 'status', message: 'Waiting for uploads to ingest…' });
        const ledgers = await Promise.all(
          payload.uploads.map((artifact) => waitForIngestionReady(artifact.id))
        );

        const storeNames = new Set(
          ledgers
            .map((ledger) => ledger.ingestion.fileSearchStoreName)
            .filter((value): value is string => Boolean(value))
        );

        if (storeNames.size === 0) {
          throw new Error('No File Search store references found for the provided uploads.');
        }

        if (storeNames.size > 1) {
          throw new Error('Uploads span multiple File Search stores, which is not supported yet.');
        }

        const [fileSearchStoreName] = Array.from(storeNames);
        const documents = summarizeUploadsForPrompt(ledgers);
        const presetLabel = payload.prompt.presetId
          ? getPromptPresetById(payload.prompt.presetId)?.label
          : undefined;

        push({ type: 'status', message: 'Calling Gemini…' });
        const result = await streamTestCaseGeneration({
          instruction: payload.prompt.instruction,
          presetLabel,
          documents,
          fileSearchStoreName,
          traceId,
          onTextChunk: (text) => push({ type: 'delta', text }),
        });

        const cards = parseCardsFromResponse(result.rawOutput);
        cards.forEach((card) => push({ type: 'card', card }));
        push({ type: 'done', usage: result.usage });
        controller.close();
      } catch (error) {
        push({
          type: 'error',
          message: error instanceof Error ? error.message : 'Generation failed.',
        });
        controller.close();
      }
    },
  });

  return new NextResponse(stream, {
    headers: {
      'Content-Type': 'application/x-ndjson; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}
