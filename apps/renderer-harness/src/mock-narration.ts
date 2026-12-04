import type { NarrationBus, NarrationEventMap } from '@paper-clippy/contract';
type ActiveUtterance = {
  stepId: string;
  words: string[];
  index: number;
  startedAt: number;
  durationMs: number;
  resolve: (result: { durationMs: number }) => void;
};
export class MockNarrationBus implements NarrationBus {
  private readonly listeners = new Map<keyof NarrationEventMap, Set<(payload: never) => void>>();
  private active: ActiveUtterance | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  speak(stepId: string, text: string): Promise<{ durationMs: number }> {
    this.cancel();
    const words = text.split(/\s+/).filter(Boolean);
    const durationMs = Math.max(900, words.length * 180);
    return new Promise((resolve) => {
      this.active = { stepId, words, index: 0, startedAt: performance.now(), durationMs, resolve };
      this.schedule();
    });
  }
  cancel(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    if (this.active) {
      const active = this.active;
      this.active = null;
      this.emit('cancel', { stepId: active.stepId });
      active.resolve({ durationMs: performance.now() - active.startedAt });
    }
  }
  pause(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.emit('pause', this.active ? { stepId: this.active.stepId } : {});
  }
  resume(): void {
    this.emit('resume', this.active ? { stepId: this.active.stepId } : {});
    this.schedule();
  }
  on<E extends keyof NarrationEventMap>(
    event: E,
    callback: (payload: NarrationEventMap[E]) => void,
  ): () => void {
    const listeners = this.listeners.get(event) ?? new Set<(payload: never) => void>();
    listeners.add(callback as (payload: never) => void);
    this.listeners.set(event, listeners);
    return () => listeners.delete(callback as (payload: never) => void);
  }
  private emit<E extends keyof NarrationEventMap>(event: E, payload: NarrationEventMap[E]): void {
    for (const listener of this.listeners.get(event) ?? []) listener(payload as never);
  }
  private schedule(): void {
    const active = this.active;
    if (!active || this.timer) return;
    this.timer = setTimeout(
      () => {
        this.timer = null;
        if (!this.active) return;
        const word = active.words[active.index];
        if (!word) {
          this.finish(active);
          return;
        }
        const charIndex =
          active.words.slice(0, active.index).join(' ').length + (active.index ? 1 : 0);
        this.emit('word', { stepId: active.stepId, word, charIndex });
        active.index += 1;
        if (active.index >= active.words.length) this.finish(active);
        else this.schedule();
      },
      active.durationMs / Math.max(1, active.words.length),
    );
  }
  private finish(active: ActiveUtterance): void {
    if (this.active !== active) return;
    this.active = null;
    this.emit('end', { stepId: active.stepId });
    active.resolve({ durationMs: active.durationMs });
  }
}
