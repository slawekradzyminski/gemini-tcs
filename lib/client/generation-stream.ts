import type {
  GenerationStreamEvent,
  GenerationStreamHandlers,
  GenerationStreamPlanEvent,
  GenerationStreamCardEvent,
  GenerationStreamErrorEvent,
  GenerationStreamDoneEvent,
} from '@/types/client';

const toObjectives = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((objective): objective is string => typeof objective === 'string') : [];

type HandleGenerationStreamOptions = {
  stream: ReadableStream<Uint8Array>;
  handlers?: GenerationStreamHandlers;
};

export const handleGenerationStream = async ({
  stream,
  handlers = {},
}: HandleGenerationStreamOptions): Promise<{ streamErrored: boolean }> => {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let stop = false;
  let streamErrored = false;

  const processPlan = (event: GenerationStreamPlanEvent) => {
    handlers.onPlan?.(event.summary, toObjectives(event.objectives));
  };

  const processCard = (event: GenerationStreamCardEvent) => {
    if (event.card && typeof event.card === 'object') {
      handlers.onCard?.(event.card);
    }
  };

  const processError = (event: GenerationStreamErrorEvent) => {
    streamErrored = true;
    stop = true;
    handlers.onError?.(event.message ?? 'Generation failed.');
  };

  const processDone = (event: GenerationStreamDoneEvent) => {
    stop = true;
    handlers.onDone?.(event);
  };

  const processEvent = (event: GenerationStreamEvent) => {
    switch (event.type) {
      case 'status':
        if (typeof event.message === 'string') {
          handlers.onStatus?.(event.message);
        }
        break;
      case 'delta':
        if (typeof event.text === 'string') {
          handlers.onDelta?.(event.text);
        }
        break;
      case 'plan':
        processPlan(event);
        break;
      case 'card':
        processCard(event);
        break;
      case 'error':
        processError(event);
        break;
      case 'done':
        processDone(event);
        break;
      default:
        break;
    }
  };

  const emitLines = () => {
    let newlineIndex = buffer.indexOf('\n');
    while (newlineIndex >= 0) {
      const line = buffer.slice(0, newlineIndex).trim();
      buffer = buffer.slice(newlineIndex + 1);
      if (line.length > 0) {
        try {
          const parsed = JSON.parse(line);
          if (parsed && typeof parsed === 'object' && 'type' in parsed) {
            processEvent(parsed as GenerationStreamEvent);
          }
        } catch (error) {
          handlers.onMalformedChunk?.(line, error);
        }
      }
      newlineIndex = buffer.indexOf('\n');
    }
  };

  const flushTrailingBuffer = () => {
    const trimmed = buffer.trim();
    if (trimmed.length === 0) {
      return;
    }
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed && typeof parsed === 'object' && 'type' in parsed) {
        processEvent(parsed as GenerationStreamEvent);
      }
    } catch (error) {
      handlers.onMalformedChunk?.(trimmed, error);
    }
  };

  try {
    while (!stop) {
      const { value, done } = await reader.read();
      if (done) {
        buffer += decoder.decode();
        break;
      }
      buffer += decoder.decode(value, { stream: true });
      emitLines();
    }
    flushTrailingBuffer();
  } finally {
    if (stop) {
      await reader.cancel().catch(() => undefined);
    }
    reader.releaseLock();
  }

  return { streamErrored };
};
