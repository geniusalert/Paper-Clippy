import { describe, expect, it, vi } from 'vitest';
import { NarrationBusImpl } from './narration-bus';

function unavailable() {
  return Promise.resolve(
    new Response(JSON.stringify({ available: false }), {
      status: 503,
      headers: { 'content-type': 'application/json' },
    }),
  );
}

function speechHarness() {
  const utterances: Array<{
    text: string;
    onboundary: ((event: { name?: string; charIndex: number }) => void) | null;
    onend: (() => void) | null;
    onerror: (() => void) | null;
  }> = [];
  const synthesis = { speak: vi.fn(), cancel: vi.fn() };
  synthesis.speak.mockImplementation((utterance) => utterances.push(utterance));
  return {
    utterances,
    synthesis,
    createUtterance: (text: string) => ({ text, onboundary: null, onend: null, onerror: null }),
  };
}

describe('NarrationBusImpl', () => {
  it('falls back to browser speech and emits one end event', async () => {
    const speech = speechHarness();
    let now = 100;
    const bus = new NarrationBusImpl({
      fetch: unavailable as typeof fetch,
      ...speech,
      now: () => now,
    });
    const ended = vi.fn();
    bus.on('end', ended);
    const speaking = bus.speak('step-1', 'Force changes motion.');
    await vi.waitFor(() => expect(speech.utterances).toHaveLength(1));
    now = 850;
    speech.utterances[0]!.onend?.();
    await expect(speaking).resolves.toEqual({ durationMs: 750 });
    expect(ended).toHaveBeenCalledOnce();
  });

  it('serializes queued utterances', async () => {
    const speech = speechHarness();
    const bus = new NarrationBusImpl({
      fetch: unavailable as typeof fetch,
      ...speech,
      now: () => 0,
    });
    const first = bus.speak('one', 'First');
    const second = bus.speak('two', 'Second');
    await vi.waitFor(() => expect(speech.utterances).toHaveLength(1));
    speech.utterances[0]!.onend?.();
    await first;
    await vi.waitFor(() => expect(speech.utterances).toHaveLength(2));
    speech.utterances[1]!.onend?.();
    await second;
    expect(speech.synthesis.speak).toHaveBeenCalledTimes(2);
  });

  it('cancels active and queued speech and settles both promises', async () => {
    const speech = speechHarness();
    const bus = new NarrationBusImpl({
      fetch: unavailable as typeof fetch,
      ...speech,
      now: () => 10,
    });
    const cancelled = vi.fn();
    bus.on('cancel', cancelled);
    const first = bus.speak('one', 'First');
    const second = bus.speak('two', 'Second');
    await vi.waitFor(() => expect(speech.utterances).toHaveLength(1));
    bus.cancel();
    await expect(first).resolves.toEqual({ durationMs: 0 });
    await expect(second).resolves.toEqual({ durationMs: 0 });
    expect(speech.synthesis.cancel).toHaveBeenCalledOnce();
    expect(cancelled).toHaveBeenCalledWith({ stepId: 'one' });
  });

  it('emits word boundaries from browser synthesis', async () => {
    const speech = speechHarness();
    const bus = new NarrationBusImpl({
      fetch: unavailable as typeof fetch,
      ...speech,
      now: () => 0,
    });
    const word = vi.fn();
    bus.on('word', word);
    const speaking = bus.speak('one', 'Force changes motion');
    await vi.waitFor(() => expect(speech.utterances).toHaveLength(1));
    speech.utterances[0]!.onboundary?.({ name: 'word', charIndex: 6 });
    speech.utterances[0]!.onend?.();
    await speaking;
    expect(word).toHaveBeenCalledWith({ stepId: 'one', word: 'changes', charIndex: 6 });
  });
});
