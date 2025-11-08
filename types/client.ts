import type { PromptPresetId } from '@/lib/constants/prompt-presets';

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
  presetId?: PromptPresetId;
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
};
