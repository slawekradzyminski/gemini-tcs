import type { GenerateContentResponseUsageMetadata } from '@google/genai';

export type DocumentContext = {
  documentName: string;
  originalName: string;
};

export type StreamOptions = {
  instruction: string;
  presetLabel?: string;
  documents: DocumentContext[];
  fileSearchStoreName: string;
  traceId: string;
  onTextChunk?: (text: string) => void;
};

export type StreamResult = {
  rawOutput: string;
  usage?: GenerateContentResponseUsageMetadata;
};
