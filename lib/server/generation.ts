import crypto from 'node:crypto';
import type { TestCaseCard } from '@/types/client';
import type { DocumentContext, StreamOptions, StreamResult } from '@/types/generation';
import { ModelResponseSchema } from '@/schemas/generation';
import { MODEL_NAME, RESPONSE_SCHEMA, SYSTEM_INSTRUCTION, RESPONSE_SCHEMA_PROMPT } from '@/lib/constants/generation';
import { extractTextFromChunk, coerceJson } from '@/lib/utils/gemini';
import { getGeminiClient } from '@/lib/server/file-search';
import type { UploadLedger } from '@/lib/server/uploads';
import { recordLLMEvent } from '@/lib/server/observability';
import type { GenerateContentResponseUsageMetadata } from '@google/genai';

const MAX_OUTPUT_TOKENS = 4096;

export async function streamTestCaseGeneration(options: StreamOptions): Promise<StreamResult> {
  const ai = getGeminiClient();
  const prompt = buildPrompt(options);
  const topK = Math.min(12, Math.max(4, options.documents.length * 3));
  const temperature = 0.35;
  const thinkingBudget = 768;

  recordLLMEvent({
    type: 'request.started',
    traceId: options.traceId,
    payload: {
      model: MODEL_NAME,
      prompt,
      instruction: options.instruction,
      systemInstruction: SYSTEM_INSTRUCTION,
      documents: options.documents,
      fileSearchStoreName: options.fileSearchStoreName,
      options: {
        temperature,
        maxOutputTokens: MAX_OUTPUT_TOKENS,
        thinkingBudget,
        topK,
      },
    },
  });

  const contents = [
    {
      role: 'user',
      parts: [{ text: prompt }],
    },
  ];

  let response;

  try {
    response = await ai.models.generateContentStream({
      model: MODEL_NAME,
      contents,
      tools: [
        {
          fileSearch: {
            fileSearchStoreNames: [options.fileSearchStoreName],
            topK,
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
        temperature,
        maxOutputTokens: MAX_OUTPUT_TOKENS,
        thinkingConfig: {
          includeThoughts: false,
          thinkingBudget,
        },
        systemInstruction: {
          role: 'system',
          parts: [{ text: SYSTEM_INSTRUCTION }],
        },
      },
    });
  } catch (error) {
    recordLLMEvent({
      type: 'response.failed',
      traceId: options.traceId,
      payload: {
        stage: 'request',
        message: error instanceof Error ? error.message : 'Gemini request failed.',
        stack: error instanceof Error ? error.stack : undefined,
      },
    });
    throw error;
  }

  let rawOutput = '';
  let usage: GenerateContentResponseUsageMetadata | undefined;
  let chunkIndex = 0;

  try {
    for await (const chunk of response) {
      usage = chunk.usageMetadata ?? usage;
      const text = extractTextFromChunk(chunk);
      if (text) {
        rawOutput += text;
        options.onTextChunk?.(text);
      }
      recordLLMEvent({
        type: 'chunk.received',
        traceId: options.traceId,
        payload: {
          index: chunkIndex,
          text,
          chunk,
        },
      });
      chunkIndex += 1;
    }
  } catch (error) {
    recordLLMEvent({
      type: 'response.failed',
      traceId: options.traceId,
      payload: {
        stage: 'stream',
        message: error instanceof Error ? error.message : 'Gemini stream failed.',
        stack: error instanceof Error ? error.stack : undefined,
      },
    });
    throw error;
  }

  recordLLMEvent({
    type: 'response.completed',
    traceId: options.traceId,
    payload: {
      rawOutput,
      usage,
    },
  });

  return { rawOutput, usage };
};

export type ParsedModelResponse = {
  summary: string;
  objectives: string[];
  cards: TestCaseCard[];
};

export const parseModelResponse = (raw: string): ParsedModelResponse => {
  const parsedJson = coerceJson(raw);
  const validation = ModelResponseSchema.safeParse(parsedJson);
  if (!validation.success) {
    throw new Error('Model response failed schema validation.');
  }

  const cards = validation.data.cards.map((card, index) => ({
    ...card,
    id: card.id ?? `card-${crypto.randomUUID()}-${index}`,
  }));

  return {
    summary: validation.data.summary,
    objectives: validation.data.objectives,
    cards,
  };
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
  return `Generate structured QA test cases from the following instruction.
Instruction: ${options.instruction}
First, craft a concise feature summary (<= 120 words) grounded strictly in the uploaded documents.
Next, list 3-6 ordered test objectives that explain the QA strategy (why each test area matters) before enumerating detailed cases.
Consider which smoke, regression, and negative scenarios matter most based on the uploaded docs, and fill any obvious gaps even if the instruction is brief.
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
