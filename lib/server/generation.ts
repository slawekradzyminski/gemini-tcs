import crypto from 'node:crypto';
import { TestCaseCardSchema, type TestCaseCard } from '@/lib/models/client';
import { getGeminiClient } from '@/lib/server/file-search';
import type { UploadLedger } from '@/lib/server/uploads';
import type { GenerateContentResponseUsageMetadata } from '@google/genai';
import { z } from 'zod';

const MODEL_NAME = 'models/gemini-2.5-flash';

const RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    cards: {
      type: 'array',
      minItems: 3,
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          title: { type: 'string' },
          priority: { type: 'string', enum: ['P0', 'P1', 'P2'] },
          risk: { type: 'string', enum: ['Low', 'Medium', 'High'] },
          steps: {
            type: 'array',
            minItems: 3,
            items: { type: 'string' },
          },
          expected: { type: 'string' },
          citations: {
            type: 'array',
            items: { type: 'string' },
          },
        },
        required: ['title', 'priority', 'risk', 'steps', 'expected'],
      },
    },
  },
  required: ['cards'],
} as const;

const SYSTEM_INSTRUCTION = `You are a QA lead that produces grounded, practical test cases.
- Always cite the uploaded documents using \\"<fileName>\\" or \\"<fileName>#page=N\\".
- Prioritize requirements that keep the service alive before exploratory edge cases.
- Use concise titles and actionable steps (no paragraphs).
- Map priorities to business impact (P0 = outage, P1 = severe degradation, P2 = nice-to-have).
- Call out negative paths and validation scenarios when the prompt asks for them.`;

const RESPONSE_SCHEMA_PROMPT = JSON.stringify(RESPONSE_SCHEMA, null, 2);

const ModelResponseSchema = z.object({
  cards: TestCaseCardSchema.extend({ id: z.string().optional() }).array(),
});

type DocumentContext = {
  documentName: string;
  originalName: string;
};

type StreamOptions = {
  instruction: string;
  presetLabel?: string;
  documents: DocumentContext[];
  fileSearchStoreName: string;
  onTextChunk?: (text: string) => void;
};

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
      maxOutputTokens: 2048,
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
}

function extractTextFromChunk(chunk: unknown) {
  if (!chunk || typeof chunk !== 'object') {
    return '';
  }
  const candidates = (chunk as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> }).candidates;
  if (!candidates?.length) {
    return '';
  }
  const parts = candidates[0]?.content?.parts ?? [];
  return parts
    .map((part) => (typeof part?.text === 'string' ? part.text : ''))
    .join('');
}

export function parseCardsFromResponse(raw: string): TestCaseCard[] {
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

export function buildDocumentSummary(documents: DocumentContext[]) {
  if (documents.length === 0) {
    return 'No documents were provided.';
  }
  return documents
    .map((doc, index) => `${index + 1}. ${doc.originalName}`)
    .join('\n');
}

function buildPrompt(options: StreamOptions) {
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

export function summarizeUploadsForPrompt(ledgers: UploadLedger[]) {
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

export type StreamResult = {
  rawOutput: string;
  usage?: GenerateContentResponseUsageMetadata;
};

function coerceJson(raw: string) {
  const trimmed = raw.trim();
  try {
    return JSON.parse(trimmed);
  } catch (error) {
    const start = trimmed.indexOf('{');
    const end = trimmed.lastIndexOf('}');
    if (start >= 0 && end > start) {
      const candidate = trimmed.slice(start, end + 1);
      return JSON.parse(candidate);
    }
    throw error;
  }
}
