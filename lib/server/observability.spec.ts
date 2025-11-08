import fs from 'node:fs';
import fsPromises from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import type { LLMTraceEvent } from '@/types/observability/llm';

const buildEvent = (traceId: string): LLMTraceEvent => ({
  type: 'request.started',
  traceId,
  payload: {
    model: 'models/test',
    prompt: 'Prompt body',
    instruction: 'Do something',
    systemInstruction: 'Follow rules',
    presetLabel: 'Smoke',
    documents: [],
    fileSearchStoreName: 'fileSearchStores/test',
    options: {
      temperature: 0.2,
      maxOutputTokens: 128,
      thinkingBudget: 64,
      topK: 4,
    },
  },
});

describe('recordLLMEvent', () => {
  let originalCwd: string;
  let tmpDir: string;
  let consoleSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(async () => {
    originalCwd = process.cwd();
    tmpDir = await fsPromises.mkdtemp(path.join(os.tmpdir(), 'llmlog-spec-'));
    process.chdir(tmpDir);
    consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
  });

  afterEach(async () => {
    process.chdir(originalCwd);
    await fsPromises.rm(tmpDir, { recursive: true, force: true });
    consoleSpy.mockRestore();
    vi.resetModules();
    process.env.LLM_OBSERVABILITY_ENABLED = 'false';
  });

  it('does not write logs when observability is disabled', async () => {
    process.env.LLM_OBSERVABILITY_ENABLED = 'false';
    vi.resetModules();
    const { recordLLMEvent } = await import('@/lib/server/observability');
    recordLLMEvent(buildEvent('trace-disabled'));
    const exists = fs.existsSync(path.join(tmpDir, 'llmlogs'));
    expect(exists).toBe(false);
    expect(consoleSpy).not.toHaveBeenCalled();
  });

  it('writes pretty JSON events when observability is enabled', async () => {
    process.env.LLM_OBSERVABILITY_ENABLED = 'true';
    vi.resetModules();
    const { recordLLMEvent } = await import('@/lib/server/observability');
    const traceId = 'trace-enabled';
    recordLLMEvent(buildEvent(traceId));
    const logPath = path.join(tmpDir, 'llmlogs', `${traceId}.log`);
    const contents = await fsPromises.readFile(logPath, 'utf8');
    expect(contents).toContain('"type": "request.started"');
    expect(contents.trim().endsWith('}')).toBe(true);
    expect(consoleSpy).toHaveBeenCalledTimes(1);
  });
});
