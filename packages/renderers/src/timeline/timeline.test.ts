import { lessonFixtures, newtonLesson } from '@paper-clippy/contract';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { deriveLessonTiming, deriveStepDuration, RafTimeline } from './timeline';
class FakeFrames {
  callbacks: FrameRequestCallback[] = [];
  raf = (callback: FrameRequestCallback): number => {
    this.callbacks.push(callback);
    return this.callbacks.length;
  };
  cancel = (): void => {};
  run(now: number): void {
    this.callbacks.shift()?.(now);
  }
}
describe('RAF timeline', () => {
  it('changes speed without moving backward mid-step', () => {
    const frames = new FakeFrames();
    const timeline = new RafTimeline(newtonLesson, frames.raf, frames.cancel);
    timeline.play();
    frames.run(100);
    frames.run(200);
    expect(timeline.currentMs).toBe(100);
    timeline.setSpeed(2);
    frames.run(300);
    expect(timeline.currentMs).toBe(300);
  });
  it('clamps seeking past either end', () => {
    const timeline = new RafTimeline(
      newtonLesson,
      () => 1,
      () => {},
    );
    timeline.seek(-100);
    expect(timeline.currentMs).toBe(0);
    timeline.seek(timeline.totalMs + 100);
    expect(timeline.currentMs).toBe(timeline.totalMs);
  });
  it('keeps seek read-back in range for arbitrary times', () => {
    const timeline = new RafTimeline(
      newtonLesson,
      () => 1,
      () => {},
    );
    fc.assert(
      fc.property(fc.double({ min: -100_000, max: 100_000, noNaN: true }), (time) => {
        timeline.seek(time);
        expect(timeline.currentMs).toBe(Math.min(timeline.totalMs, Math.max(0, time)));
      }),
      { numRuns: 100 },
    );
  });
  it('pause then play never moves the clock backward', () => {
    const frames = new FakeFrames();
    const timeline = new RafTimeline(newtonLesson, frames.raf, frames.cancel);
    timeline.play();
    frames.run(10);
    frames.run(30);
    timeline.pause();
    const pausedAt = timeline.currentMs;
    timeline.play();
    frames.run(1000);
    frames.run(1016);
    expect(timeline.currentMs).toBeGreaterThanOrEqual(pausedAt);
  });
  it('derives total time as the sum of all step durations', () => {
    for (const fixture of lessonFixtures) {
      const timeline = new RafTimeline(
        fixture,
        () => 1,
        () => {},
      );
      expect(timeline.totalMs).toBe(
        fixture.steps.reduce((sum, step) => sum + deriveStepDuration(step), 0),
      );
      expect(deriveLessonTiming(fixture).at(-1)?.endMs).toBe(timeline.totalMs);
      for (const step of fixture.steps)
        for (const stroke of step.board.strokes)
          expect(stroke.delayMs + stroke.drawMs).toBeLessThanOrEqual(deriveStepDuration(step));
    }
  });
});
