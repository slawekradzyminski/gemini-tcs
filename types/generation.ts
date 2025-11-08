import type { GenerateContentResponseUsageMetadata } from '@google/genai';

export type GenerationModelId =
  | 'models/gemini-2.5-flash'
  | 'models/gemini-2.5-pro'
  | 'models/gemini-2.5-flash-lite';

export type DocumentContext = {
  documentName: string;
  originalName: string;
};

export type StreamOptions = {
  instruction: string;
  documents: DocumentContext[];
  fileSearchStoreName?: string;
  traceId: string;
  onTextChunk?: (text: string) => void;
  model: GenerationModelId;
};

export type StreamResult = {
  rawOutput: string;
  usage?: GenerateContentResponseUsageMetadata;
};
