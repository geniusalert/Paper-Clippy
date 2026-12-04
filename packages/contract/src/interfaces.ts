export type Unsubscribe = () => void;

export interface NarrationWordEvent {
  stepId: string;
  word: string;
  charIndex: number;
}

export interface NarrationEventMap {
  word: NarrationWordEvent;
  end: { stepId: string };
  cancel: { stepId?: string };
  pause: { stepId?: string };
  resume: { stepId?: string };
}

export interface NarrationBus {
  speak(stepId: string, text: string): Promise<{ durationMs: number }>;
  cancel(): void;
  pause?(): void;
  resume?(): void;
  on<E extends keyof NarrationEventMap>(
    event: E,
    callback: (payload: NarrationEventMap[E]) => void,
  ): Unsubscribe;
}

export interface TimelineSnapshot {
  currentMs: number;
  currentStepId: string;
  playing: boolean;
  speed: number;
}

export interface TimelineController {
  play(): void;
  pause(): void;
  seek(ms: number): void;
  setSpeed(speed: number): void;
  onStepChange(callback: (stepId: string) => void): Unsubscribe;
  onTimeChange(callback: (snapshot: TimelineSnapshot) => void): Unsubscribe;
  destroy(): void;
  readonly totalMs: number;
  readonly currentMs: number;
  readonly currentStepId: string;
  readonly playing: boolean;
  readonly speed: number;
}
