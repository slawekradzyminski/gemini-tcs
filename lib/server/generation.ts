import crypto from 'node:crypto';
import type { TestCaseCard } from '@/types/client';
import type { DocumentContext, StreamOptions, StreamResult } from '@/types/generation';
import { TestCaseCardSchema } from '@/schemas/client';
import { ModelResponseSchema } from '@/schemas/generation';
import { MODEL_NAME, RESPONSE_SCHEMA, SYSTEM_INSTRUCTION, RESPONSE_SCHEMA_PROMPT } from '@/lib/constants/generation';
import { extractTextFromChunk, coerceJson } from '@/lib/utils/gemini';
import { getGeminiClient } from '@/lib/server/file-search';
import type { UploadLedger } from '@/lib/server/uploads';
import type { GenerateContentResponseUsageMetadata } from '@google/genai';

const MAX_OUTPUT_TOKENS = 4096;

export async function streamTestCaseGeneration(options: StreamOptions) {
  const ai = getGeminiClient();
  const contents = [
    {
      role: 'user',
      parts: [{ text: buildPrompt(options) }],
    },
  ];

  const response = await ai.models.generateContentStream({
    model: MODEL_NAME,
    contents,
    tools: [
      {
        fileSearch: {
          fileSearchStoreNames: [options.fileSearchStoreName],
          topK: Math.min(12, Math.max(4, options.documents.length * 3)),
        },
      },
    ],
    toolConfig: {
      retrievalConfig: {
        languageCode: 'en',
      },
    },
    config: {
      responseMimeType: 'application/json',
      responseSchema: RESPONSE_SCHEMA,
      temperature: 0.35,
      maxOutputTokens: MAX_OUTPUT_TOKENS,
      thinkingConfig: {
        includeThoughts: false,
        thinkingBudget: 768,
      },
      systemInstruction: {
        role: 'system',
        parts: [{ text: SYSTEM_INSTRUCTION }],
      },
    },
  });

  let rawOutput = '';
  let usage: GenerateContentResponseUsageMetadata | undefined;

  for await (const chunk of response) {
    usage = chunk.usageMetadata ?? usage;
    const text = extractTextFromChunk(chunk);
    if (text) {
      rawOutput += text;
      options.onTextChunk?.(text);
    }
  }

  return { rawOutput, usage };
};

export const parseCardsFromResponse = (raw: string): TestCaseCard[] => {
  const parsedJson = coerceJson(raw);
  const validation = ModelResponseSchema.safeParse(parsedJson);
  if (!validation.success) {
    throw new Error('Model response failed schema validation.');
  }

  return validation.data.cards.map((card, index) => ({
    ...card,
    id: card.id ?? `card-${crypto.randomUUID()}-${index}`,
  }));
}

export const buildDocumentSummary = (documents: DocumentContext[]) => {
  if (documents.length === 0) {
    return 'No documents were provided.';
  }
  return documents
    .map((doc, index) => `${index + 1}. ${doc.originalName}`)
    .join('\n');
}

const buildPrompt = (options: StreamOptions) => {
  const summary = buildDocumentSummary(options.documents);
  const preset = options.presetLabel ? `Preset guidance: ${options.presetLabel}.` : '';
  return `Generate structured QA test cases from the following instruction.
Instruction: ${options.instruction}
${preset}
Uploaded documents (reference them in citations):\n${summary}

Return between 5 and 8 cards grounded in the cited documents. Each card must describe:
- title
- priority (P0/P1/P2)
- risk (Low/Medium/High)
- specific ordered steps
- expected result referencing the docs
- citations array referencing docs by file name or page number.

Respond ONLY with minified JSON that validates against this schema. Do not include prose, markdown, or explanations outside the JSON payload:
${RESPONSE_SCHEMA_PROMPT}`;
}

export const summarizeUploadsForPrompt = (ledgers: UploadLedger[]) => {
  return ledgers.map((ledger) => {
    if (!ledger.ingestion.documentName) {
      throw new Error(`Upload ${ledger.uploadId} is missing a File Search document reference.`);
    }
    return {
      documentName: ledger.ingestion.documentName,
      originalName: ledger.originalName,
    } satisfies DocumentContext;
  });
}
