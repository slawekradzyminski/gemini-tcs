import type { DocumentContext } from '@/types/generation';
import type { GenerateContentResponseUsageMetadata } from '@google/genai';

export type LLMTraceRequestPayload = {
  model: string;
  prompt: string;
  instruction: string;
  systemInstruction: string;
  presetLabel?: string;
  documents: DocumentContext[];
  fileSearchStoreName: string;
  options: {
    temperature: number;
    maxOutputTokens: number;
    thinkingBudget: number;
    topK: number;
  };
};

export type LLMTraceChunkPayload = {
  index: number;
  text?: string;
  chunk: unknown;
};

export type LLMTraceCompletionPayload = {
  rawOutput: string;
  usage?: GenerateContentResponseUsageMetadata;
};

export type LLMTraceErrorPayload = {
  stage: 'request' | 'stream' | 'response';
  message: string;
  stack?: string;
};

export type LLMTraceEvent =
  | {
      type: 'request.started';
      traceId: string;
      payload: LLMTraceRequestPayload;
    }
  | {
      type: 'chunk.received';
      traceId: string;
      payload: LLMTraceChunkPayload;
    }
  | {
      type: 'response.completed';
      traceId: string;
      payload: LLMTraceCompletionPayload;
    }
  | {
      type: 'response.failed';
      traceId: string;
      payload: LLMTraceErrorPayload;
    };
