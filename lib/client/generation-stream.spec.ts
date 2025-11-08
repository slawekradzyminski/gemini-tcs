import { ReadableStream } from 'node:stream/web';
import { describe, expect, it, vi } from 'vitest';
import { handleGenerationStream } from '@/lib/client/generation-stream';

const encoder = new TextEncoder();

const createStream = (chunks: string[]) =>
  new ReadableStream<Uint8Array>({
    start(controller) {
      chunks.forEach((chunk) => controller.enqueue(encoder.encode(chunk)));
      controller.close();
    },
  });

describe('handleGenerationStream', () => {
  it('routes parsed events to matching handlers', async () => {
    // given
    const card = {
      id: 'card-1',
      title: 'Primary flow',
      priority: 'P0',
      risk: 'High',
      steps: ['Do a thing'],
      expected: 'Works',
    };
    const chunks = [
      `${JSON.stringify({ type: 'status', message: 'Loading' })}\n${JSON.stringify({ type: 'delta', text: 'Part ' })}\n`,
      `${JSON.stringify({ type: 'delta', text: 'Two' })}\n`,
      `${JSON.stringify({ type: 'plan', summary: 'Overview', objectives: ['alpha', 'beta'] })}\n`,
      `${JSON.stringify({ type: 'card', card })}\n`,
      `${JSON.stringify({ type: 'done', usage: { tokens: 10 } })}`,
    ];
    const onStatus = vi.fn();
    const onDelta = vi.fn();
    const onPlan = vi.fn();
    const onCard = vi.fn();
    const onDone = vi.fn();

    // when
    const result = await handleGenerationStream({
      stream: createStream(chunks),
      handlers: { onStatus, onDelta, onPlan, onCard, onDone },
    });

    // then
    expect(result.streamErrored).toBe(false);
    expect(onStatus).toHaveBeenCalledWith('Loading');
    expect(onDelta).toHaveBeenCalledTimes(2);
    expect(onPlan).toHaveBeenCalledWith('Overview', ['alpha', 'beta']);
    expect(onCard).toHaveBeenCalledWith(card);
    expect(onDone).toHaveBeenCalledWith({ type: 'done', usage: { tokens: 10 } });
  });

  it('returns streamErrored when an error event is encountered', async () => {
    // given
    const onError = vi.fn();
    const chunks = [
      `${JSON.stringify({ type: 'status', message: 'Waiting' })}\n`,
      `${JSON.stringify({ type: 'error', message: 'boom' })}\n`,
    ];

    // when
    const result = await handleGenerationStream({
      stream: createStream(chunks),
      handlers: { onError },
    });

    // then
    expect(result.streamErrored).toBe(true);
    expect(onError).toHaveBeenCalledWith('boom');
  });

  it('invokes malformed handler when JSON fails to parse', async () => {
    // given
    const onMalformedChunk = vi.fn();
    const chunks = ['{ type: bad json }\n', `${JSON.stringify({ type: 'done' })}`];

    // when
    await handleGenerationStream({
      stream: createStream(chunks),
      handlers: { onMalformedChunk },
    });

    // then
    expect(onMalformedChunk).toHaveBeenCalledTimes(1);
    expect(onMalformedChunk.mock.calls[0][0]).toBe('{ type: bad json }');
  });
});
