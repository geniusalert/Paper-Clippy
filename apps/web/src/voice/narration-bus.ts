import type { NarrationBus, NarrationEventMap } from '@paper-clippy/contract';

interface AudioLike {
  src: string;
  currentTime: number;
  onended: (() => void) | null;
  onerror: (() => void) | null;
  play(): Promise<void>;
  pause(): void;
}

interface UtteranceLike {
  text: string;
  onboundary: ((event: { name?: string; charIndex: number }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
}

interface SynthesisLike {
  speak(utterance: UtteranceLike): void;
  cancel(): void;
}

interface NarrationDependencies {
  fetch: typeof fetch;
  createAudio: (src: string) => AudioLike;
  synthesis: SynthesisLike | null;
  createUtterance: (text: string) => UtteranceLike;
  createObjectURL: (blob: Blob) => string;
  revokeObjectURL: (url: string) => void;
  now: () => number;
}

interface QueueItem {
  stepId: string;
  text: string;
  resolve: (result: { durationMs: number }) => void;
  settled: boolean;
}

const browserDependencies = (): NarrationDependencies => ({
  fetch: window.fetch.bind(window),
  createAudio: (src) => new Audio(src) as AudioLike,
  synthesis: window.speechSynthesis as unknown as SynthesisLike,
  createUtterance: (text) => new SpeechSynthesisUtterance(text) as unknown as UtteranceLike,
  createObjectURL: URL.createObjectURL,
  revokeObjectURL: URL.revokeObjectURL,
  now: () => performance.now(),
});

export class NarrationBusImpl implements NarrationBus {
  private readonly dependencies: NarrationDependencies;
  private readonly listeners = new Map<keyof NarrationEventMap, Set<(payload: unknown) => void>>();
  private readonly queue: QueueItem[] = [];
  private active: QueueItem | null = null;
  private activeAudio: AudioLike | null = null;
  private activeObjectUrl: string | null = null;
  private startedAt = 0;

  constructor(dependencies: Partial<NarrationDependencies> = {}) {
    this.dependencies = { ...browserDependencies(), ...dependencies };
  }

  speak(stepId: string, text: string): Promise<{ durationMs: number }> {
    const normalized = text.replace(/\s+/g, ' ').trim();
    if (!normalized) return Promise.resolve({ durationMs: 0 });
    return new Promise((resolve) => {
      this.queue.push({ stepId, text: normalized, resolve, settled: false });
      void this.playNext();
    });
  }

  cancel(): void {
    const active = this.active;
    this.activeAudio?.pause();
    if (this.activeAudio) this.activeAudio.currentTime = 0;
    this.dependencies.synthesis?.cancel();
    if (active) {
      this.emit('cancel', { stepId: active.stepId });
      this.settle(active, Math.max(0, this.dependencies.now() - this.startedAt));
    }
    for (const queued of this.queue.splice(0)) {
      this.settle(queued, 0);
    }
    this.cleanupActive();
  }

  on<E extends keyof NarrationEventMap>(
    event: E,
    callback: (payload: NarrationEventMap[E]) => void,
  ) {
    const listeners = this.listeners.get(event) ?? new Set<(payload: unknown) => void>();
    listeners.add(callback as (payload: unknown) => void);
    this.listeners.set(event, listeners);
    return () => listeners.delete(callback as (payload: unknown) => void);
  }

  private emit<E extends keyof NarrationEventMap>(event: E, payload: NarrationEventMap[E]) {
    for (const listener of this.listeners.get(event) ?? []) listener(payload);
  }

  private async playNext() {
    if (this.active) return;
    const item = this.queue.shift();
    if (!item) return;
    this.active = item;
    this.startedAt = this.dependencies.now();

    try {
      const response = await this.dependencies.fetch('/api/tts', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ text: item.text, voice: 'alloy' }),
      });
      if (this.active !== item || item.settled) return;
      if (response.ok && response.headers.get('content-type')?.startsWith('audio/')) {
        const blob = await response.blob();
        if (this.active !== item || item.settled) return;
        await this.playAudio(item, blob);
        return;
      }
    } catch {
      // Browser speech below is the deliberate offline/provider-unavailable fallback.
    }
    this.playBrowserSpeech(item);
  }

  private async playAudio(item: QueueItem, blob: Blob) {
    const objectUrl = this.dependencies.createObjectURL(blob);
    const audio = this.dependencies.createAudio(objectUrl);
    this.activeAudio = audio;
    this.activeObjectUrl = objectUrl;
    audio.onended = () => this.finish(item);
    audio.onerror = () => {
      if (this.active !== item || item.settled) return;
      this.cleanupMedia();
      this.playBrowserSpeech(item);
    };
    try {
      await audio.play();
    } catch {
      if (this.active === item && !item.settled) {
        this.cleanupMedia();
        this.playBrowserSpeech(item);
      }
    }
  }

  private playBrowserSpeech(item: QueueItem) {
    const synthesis = this.dependencies.synthesis;
    if (!synthesis) {
      this.finish(item);
      return;
    }
    const utterance = this.dependencies.createUtterance(item.text);
    utterance.onboundary = (event) => {
      if (event.name && event.name !== 'word') return;
      const tail = item.text.slice(event.charIndex);
      const word = tail.match(/^\S+/)?.[0] ?? '';
      this.emit('word', { stepId: item.stepId, word, charIndex: event.charIndex });
    };
    utterance.onend = () => this.finish(item);
    utterance.onerror = () => this.finish(item);
    synthesis.speak(utterance);
  }

  private finish(item: QueueItem) {
    if (this.active !== item || item.settled) return;
    const durationMs = Math.max(0, this.dependencies.now() - this.startedAt);
    this.emit('end', { stepId: item.stepId });
    this.settle(item, durationMs);
    this.cleanupActive();
    void this.playNext();
  }

  private settle(item: QueueItem, durationMs: number) {
    if (item.settled) return;
    item.settled = true;
    item.resolve({ durationMs });
  }

  private cleanupMedia() {
    if (this.activeObjectUrl) this.dependencies.revokeObjectURL(this.activeObjectUrl);
    this.activeObjectUrl = null;
    this.activeAudio = null;
  }

  private cleanupActive() {
    this.cleanupMedia();
    this.active = null;
  }
}
