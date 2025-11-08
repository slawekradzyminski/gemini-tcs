import fs from 'node:fs';
import path from 'node:path';
import { serverEnv } from '@/lib/env/server';
import type { LLMTraceEvent } from '@/types/observability/llm';

const LOG_DIR = path.join(process.cwd(), 'llmlogs');
let logDirReady = false;
const traceFilenameMap = new Map<string, string>();

const formatTimestamp = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const seconds = String(date.getSeconds()).padStart(2, '0');
  const milliseconds = String(date.getMilliseconds()).padStart(3, '0');
  return `${year}-${month}-${day}_${hours}-${minutes}-${seconds}-${milliseconds}`;
};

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

  let filename = traceFilenameMap.get(event.traceId);
  if (!filename) {
    const now = new Date();
    filename = `${formatTimestamp(now)}.log`;
    traceFilenameMap.set(event.traceId, filename);
  }

  const enriched = {
    ...event,
    payload: toSerializable(event.payload),
    timestamp: new Date().toISOString(),
  };
  const logPath = path.join(LOG_DIR, filename);
  const formatted = `${JSON.stringify(enriched)}\n`;
  fs.appendFileSync(logPath, formatted);
  console.log('[llm-trace]', JSON.stringify(enriched));
};
