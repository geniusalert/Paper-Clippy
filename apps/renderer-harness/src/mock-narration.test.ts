import { afterEach, describe, expect, it, vi } from 'vitest';
import { MockNarrationBus } from './mock-narration';
afterEach(() => vi.useRealTimers());
describe('MockNarrationBus', () => {
  it('emits indexed words and resolves when the declared duration ends', async () => {
    vi.useFakeTimers();
    const bus = new MockNarrationBus();
    const words: Array<[string, number]> = [];
    let ended = false;
    bus.on('word', (event) => words.push([event.word, event.charIndex]));
    bus.on('end', () => {
      ended = true;
    });
    const spoken = bus.speak('step', 'one two');
    await vi.advanceTimersByTimeAsync(900);
    expect(words).toEqual([
      ['one', 0],
      ['two', 4],
    ]);
    expect(ended).toBe(true);
    expect((await spoken).durationMs).toBe(900);
  });
});
