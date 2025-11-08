export type UploadArtifactStatus = 'pending' | 'processing' | 'ready' | 'error';

export type UploadArtifact = {
  id: string;
  name: string;
  size: number;
  type: string;
  status: UploadArtifactStatus;
  error?: string;
};

export type PromptDraft = {
  instruction: string;
  followUpQuestions?: string[];
};

export type TestCaseCard = {
  id: string;
  title: string;
  priority: 'P0' | 'P1' | 'P2';
  risk: 'Low' | 'Medium' | 'High';
  steps: string[];
  expected: string;
  citations?: string[];
};

export type GenerateRequest = {
  prompt: PromptDraft;
  uploads: Pick<UploadArtifact, 'id' | 'name' | 'status'>[];
  model: import('@/types/generation').GenerationModelId;
};

type GenerationStreamBaseEvent = {
  traceId?: string;
};

export type GenerationStreamStatusEvent = GenerationStreamBaseEvent & {
  type: 'status';
  message?: string;
};

export type GenerationStreamDeltaEvent = GenerationStreamBaseEvent & {
  type: 'delta';
  text?: string;
};

export type GenerationStreamPlanEvent = GenerationStreamBaseEvent & {
  type: 'plan';
  summary?: string;
  objectives?: unknown;
};

export type GenerationStreamCardEvent = GenerationStreamBaseEvent & {
  type: 'card';
  card?: TestCaseCard;
};

export type GenerationStreamErrorEvent = GenerationStreamBaseEvent & {
  type: 'error';
  message?: string;
};

export type GenerationStreamDoneEvent = GenerationStreamBaseEvent & {
  type: 'done';
  usage?: unknown;
};

export type GenerationStreamEvent =
  | GenerationStreamStatusEvent
  | GenerationStreamDeltaEvent
  | GenerationStreamPlanEvent
  | GenerationStreamCardEvent
  | GenerationStreamErrorEvent
  | GenerationStreamDoneEvent;

export type GenerationStreamHandlers = {
  onStatus?: (message: string) => void;
  onDelta?: (text: string) => void;
  onPlan?: (summary: string | undefined, objectives: string[]) => void;
  onCard?: (card: TestCaseCard) => void;
  onError?: (message: string) => void;
  onDone?: (event: GenerationStreamDoneEvent) => void;
  onMalformedChunk?: (chunk: string, error: unknown) => void;
};
