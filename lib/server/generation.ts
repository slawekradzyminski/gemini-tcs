import crypto from 'node:crypto';
import type { TestCaseCard } from '@/types/client';
import type { DocumentContext, StreamOptions, StreamResult } from '@/types/generation';
import { ModelResponseSchema } from '@/schemas/generation';
import { RESPONSE_SCHEMA, SYSTEM_INSTRUCTION, RESPONSE_SCHEMA_PROMPT } from '@/lib/constants/generation';
import { extractTextFromChunk, coerceJson } from '@/lib/utils/gemini';
import { getGeminiClient } from '@/lib/server/file-search';
import type { UploadLedger } from '@/lib/server/uploads';
import { recordLLMEvent } from '@/lib/server/observability';
import type { GenerateContentResponseUsageMetadata } from '@google/genai';

const MAX_OUTPUT_TOKENS = 4096;

export async function streamTestCaseGeneration(options: StreamOptions): Promise<StreamResult> {
  const ai = getGeminiClient();
  const prompt = buildPrompt(options);
  const hasFileSearchStore = Boolean(options.fileSearchStoreName);
  const docMultiplier = options.documents.length > 0 ? options.documents.length * 3 : 4;
  const topK = Math.min(12, Math.max(4, docMultiplier));
  const temperature = 0.35;
  const thinkingBudget = 768;
  const llmOptions = {
    temperature,
    maxOutputTokens: MAX_OUTPUT_TOKENS,
    thinkingBudget,
    ...(hasFileSearchStore ? { topK } : {}),
  } as const;

  recordLLMEvent({
    type: 'request.started',
    traceId: options.traceId,
    payload: {
      model: options.model,
      prompt,
      instruction: options.instruction,
      systemInstruction: SYSTEM_INSTRUCTION,
      documents: options.documents,
      fileSearchStoreName: options.fileSearchStoreName ?? undefined,
      options: llmOptions,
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
    const generationRequest: Parameters<typeof ai.models.generateContentStream>[0] = {
      model: options.model,
      contents,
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
    };

    if (hasFileSearchStore && options.fileSearchStoreName) {
      (generationRequest as any).tools = [
        {
          fileSearch: {
            fileSearchStoreNames: [options.fileSearchStoreName],
            maxNumResults: topK,
          },
        },
      ];
      (generationRequest as any).toolConfig = {
        functionCallingConfig: {
          mode: 'AUTO',
        },
      };
    }

    response = await ai.models.generateContentStream(generationRequest);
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

export const buildPrompt = (options: StreamOptions) => {
  const hasDocuments = options.documents.length > 0;
  const documentSummary = hasDocuments ? buildDocumentSummary(options.documents) : null;
  const summaryInstruction = hasDocuments
    ? 'First, craft a concise feature summary (<= 120 words) grounded strictly in the uploaded documents.'
    : 'First, craft a concise feature summary (<= 120 words) grounded strictly in the user instruction.';
  const missingInfoInstruction = hasDocuments
    ? 'If any requirement is missing from the uploaded materials, explicitly write "Not documented in uploaded materials" inside the feature summary before objectives, and do not invent the detail.'
    : 'If any requirement is missing from the prompt text, explicitly write "Not documented in prompt" inside the feature summary before objectives, and do not invent the detail.';
  const scenarioInstruction = hasDocuments
    ? 'Consider which smoke, regression, and negative scenarios matter most based on the prompt and uploaded docs. Fill any obvious gaps even if the instruction is brief.'
    : 'Consider which smoke, regression, and negative scenarios matter most based solely on the prompt.';
  const citationGuardrail = hasDocuments
    ? 'Never cite a document for facts it does not contain; if a fact is absent, call it "Not documented in uploaded materials" instead of inventing it.'
    : 'Never pretend the prompt contains details it does not; if something is absent, call it "Not documented in prompt" instead of inventing it.';
  const documentSection = hasDocuments
    ? `Uploaded documents (reference them in citations):\n${documentSummary}`
    : 'No supporting documents were uploaded. Infer every detail from the prompt text and explicitly cite the prompt as the source.';
  const expectedReference = hasDocuments ? 'the docs' : 'the prompt';
  const citationsReference = hasDocuments
    ? 'docs by file name or page number, and only when the document explicitly contains the referenced fact.'
    : 'the prompt text (e.g., "Prompt: Feature overview"), and only when the prompt explicitly contains the referenced fact.';

  return `Generate structured QA test cases from the following instruction.
Instruction: ${options.instruction}
${summaryInstruction}
${missingInfoInstruction}
Next, list ordered test objectives that explain the QA strategy (why each test area matters) before enumerating detailed cases.
${scenarioInstruction}
${citationGuardrail}
${documentSection}

Return cards grounded in ${hasDocuments ? 'the cited documents' : 'the prompt'}. Decide the number of cards to return based on the complexity of the feature and the number of requirements. For complex features, return more cards. Aim to bring value for the user. Each card must describe:
- title
- priority (P0/P1/P2)
- risk (Low/Medium/High)
- specific ordered steps
- expected result referencing ${expectedReference}
- citations array referencing ${citationsReference}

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
