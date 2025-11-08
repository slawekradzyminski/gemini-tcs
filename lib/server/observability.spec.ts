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
    const logDir = path.join(tmpDir, 'llmlogs');
    const files = await fsPromises.readdir(logDir);
    expect(files).toHaveLength(1);
    const logFile = files[0];
    expect(logFile).toMatch(/^\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}-\d{3}\.log$/);
    const logPath = path.join(logDir, logFile);
    const contents = await fsPromises.readFile(logPath, 'utf8');
    expect(contents).toContain('"type":"request.started"');
    expect(contents.trim().endsWith('}')).toBe(true);
    expect(consoleSpy).toHaveBeenCalledTimes(1);
  });

  it('groups multiple events for same trace in same timestamp file', async () => {
    process.env.LLM_OBSERVABILITY_ENABLED = 'true';
    vi.resetModules();
    const { recordLLMEvent } = await import('@/lib/server/observability');
    const traceId = 'trace-grouped';

    // Record multiple events for same trace
    recordLLMEvent(buildEvent(traceId));
    recordLLMEvent({
      type: 'chunk.received',
      traceId,
      payload: { index: 0, text: 'test chunk', chunk: 'test chunk data' },
    });
    recordLLMEvent({
      type: 'response.completed',
      traceId,
      payload: { rawOutput: 'test output' },
    });

    const logDir = path.join(tmpDir, 'llmlogs');
    const files = await fsPromises.readdir(logDir);
    expect(files).toHaveLength(1); // Only one file for the trace
    const logFile = files[0];
    expect(logFile).toMatch(/^\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}-\d{3}\.log$/);

    const logPath = path.join(logDir, logFile);
    const contents = await fsPromises.readFile(logPath, 'utf8');
    const lines = contents.trim().split('\n').filter(line => line.trim());
    const events = lines.map((line, index) => {
      try {
        return JSON.parse(line);
      } catch (e) {
        throw new Error(`Failed to parse line ${index}: ${line}. Error: ${e}`);
      }
    });

    expect(events).toHaveLength(3);
    expect(events[0].type).toBe('request.started');
    expect(events[1].type).toBe('chunk.received');
    expect(events[2].type).toBe('response.completed');
    expect(events[0].traceId).toBe(traceId);
    expect(events[1].traceId).toBe(traceId);
    expect(events[2].traceId).toBe(traceId);
  });

  it('creates separate files for different traces', async () => {
    process.env.LLM_OBSERVABILITY_ENABLED = 'true';
    vi.resetModules();
    const { recordLLMEvent } = await import('@/lib/server/observability');

    recordLLMEvent(buildEvent('trace-1'));
    await new Promise(resolve => setTimeout(resolve, 1)); // Ensure different timestamps
    recordLLMEvent(buildEvent('trace-2'));

    const logDir = path.join(tmpDir, 'llmlogs');
    const files = await fsPromises.readdir(logDir);
    expect(files).toHaveLength(2); // Two separate files

    // Both files should have timestamp names
    files.forEach(file => {
      expect(file).toMatch(/^\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}-\d{3}\.log$/);
    });
  });
});
