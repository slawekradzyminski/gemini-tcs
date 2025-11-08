import fs from 'node:fs';
import path from 'node:path';
import { serverEnv } from '@/lib/env/server';
import type { LLMTraceEvent } from '@/types/observability/llm';

const LOG_DIR = path.join(process.cwd(), 'llmlogs');
let logDirReady = false;

const ensureLogDir = () => {
  if (logDirReady) {
    return;
  }
  fs.mkdirSync(LOG_DIR, { recursive: true });
  logDirReady = true;
};

const toSerializable = (input: unknown) => {
  if (input === undefined) {
    return undefined;
  }
  if (input === null) {
    return null;
  }
  if (typeof input === 'object') {
    try {
      return JSON.parse(JSON.stringify(input));
    } catch {
      return { error: 'serialization_failed' };
    }
  }
  return input;
};

export const recordLLMEvent = (event: LLMTraceEvent) => {
  if (!serverEnv.LLM_OBSERVABILITY_ENABLED) {
    return;
  }
  ensureLogDir();
  const enriched = {
    ...event,
    payload: toSerializable(event.payload),
    timestamp: new Date().toISOString(),
  };
  const logPath = path.join(LOG_DIR, `${event.traceId}.log`);
  const formatted = `${JSON.stringify(enriched, null, 2)}\n`;
  fs.appendFileSync(logPath, formatted);
  console.log('[llm-trace]', JSON.stringify(enriched));
};
