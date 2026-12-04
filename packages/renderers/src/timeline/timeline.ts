import type {
  LessonSpec,
  LessonStep,
  TimelineController,
  TimelineSnapshot,
  Unsubscribe,
} from '@paper-clippy/contract';

export interface StepTiming {
  id: string;
  startMs: number;
  durationMs: number;
  endMs: number;
}

export function deriveStepDuration(step: LessonStep): number {
  const exploreMs = step.explore.actions.reduce((sum, action) => sum + action.durationMs, 0);
  const boardMs = step.board.strokes.reduce(
    (max, stroke) => Math.max(max, stroke.delayMs + stroke.drawMs),
    0,
  );
  return Math.max(exploreMs, boardMs, 1);
}

export function deriveLessonTiming(lesson: LessonSpec): StepTiming[] {
  let startMs = 0;
  return lesson.steps.map((step) => {
    const durationMs = deriveStepDuration(step);
    const timing = { id: step.id, startMs, durationMs, endMs: startMs + durationMs };
    startMs += durationMs;
    return timing;
  });
}

function defaultRaf(callback: FrameRequestCallback): number {
  return requestAnimationFrame(callback);
}
function defaultCancel(id: number): void {
  cancelAnimationFrame(id);
}

export class RafTimeline implements TimelineController {
  readonly timings: readonly StepTiming[];
  readonly totalMs: number;
  currentMs = 0;
  playing = false;
  speed = 1;
  private frameId: number | null = null;
  private lastFrameMs: number | null = null;
  private readonly timeListeners = new Set<(snapshot: TimelineSnapshot) => void>();
  private readonly stepListeners = new Set<(stepId: string) => void>();
  private lastStepId: string;

  constructor(
    lesson: LessonSpec,
    private readonly raf: (callback: FrameRequestCallback) => number = defaultRaf,
    private readonly cancelRaf: (id: number) => void = defaultCancel,
  ) {
    this.timings = deriveLessonTiming(lesson);
    this.totalMs = this.timings.at(-1)?.endMs ?? 0;
    this.lastStepId = this.timings[0]?.id ?? '';
  }

  get currentStepId(): string {
    if (!this.timings.length) return '';
    return (this.timings.find((timing) => this.currentMs < timing.endMs) ?? this.timings.at(-1))!
      .id;
  }

  play(): void {
    if (this.playing || this.currentMs >= this.totalMs) return;
    this.playing = true;
    this.lastFrameMs = null;
    this.emit();
    this.frameId = this.raf(this.tick);
  }

  pause(): void {
    if (!this.playing) return;
    this.playing = false;
    this.lastFrameMs = null;
    if (this.frameId !== null) this.cancelRaf(this.frameId);
    this.frameId = null;
    this.emit();
  }

  seek(ms: number): void {
    const finiteMs = Number.isFinite(ms) ? ms : 0;
    this.currentMs = Math.min(this.totalMs, Math.max(0, finiteMs));
    this.emit();
  }

  seekStep(stepId: string): void {
    const timing = this.timings.find((candidate) => candidate.id === stepId);
    if (timing) this.seek(timing.startMs);
  }

  setSpeed(speed: number): void {
    if (!Number.isFinite(speed) || speed <= 0)
      throw new RangeError('Timeline speed must be a positive finite number');
    this.speed = speed;
    this.emit();
  }

  onStepChange(callback: (stepId: string) => void): Unsubscribe {
    this.stepListeners.add(callback);
    callback(this.currentStepId);
    return () => this.stepListeners.delete(callback);
  }

  onTimeChange(callback: (snapshot: TimelineSnapshot) => void): Unsubscribe {
    this.timeListeners.add(callback);
    callback(this.snapshot());
    return () => this.timeListeners.delete(callback);
  }

  destroy(): void {
    this.pause();
    this.timeListeners.clear();
    this.stepListeners.clear();
  }

  private readonly tick = (nowMs: number): void => {
    if (!this.playing) return;
    if (this.lastFrameMs === null) this.lastFrameMs = nowMs;
    const delta = Math.max(0, nowMs - this.lastFrameMs) * this.speed;
    this.lastFrameMs = nowMs;
    this.currentMs = Math.min(this.totalMs, this.currentMs + delta);
    if (this.currentMs >= this.totalMs) this.playing = false;
    this.emit();
    this.frameId = this.playing ? this.raf(this.tick) : null;
  };

  private snapshot(): TimelineSnapshot {
    return {
      currentMs: this.currentMs,
      currentStepId: this.currentStepId,
      playing: this.playing,
      speed: this.speed,
    };
  }

  private emit(): void {
    const stepId = this.currentStepId;
    if (stepId !== this.lastStepId) {
      this.lastStepId = stepId;
      for (const listener of this.stepListeners) listener(stepId);
    }
    const snapshot = this.snapshot();
    for (const listener of this.timeListeners) listener(snapshot);
  }
}
