import {
  lessonFixtures,
  newtonLesson,
  type NarrationBus,
  type NarrationEventMap,
} from '@paper-clippy/contract';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ExploreRenderer } from '../explore';
import { deriveLessonTiming, RafTimeline } from '../timeline';
import { WhiteboardRenderer } from '../whiteboard';
import { LessonPlayer } from './LessonPlayer';
class TestNarrationBus implements NarrationBus {
  private listeners = new Map<keyof NarrationEventMap, Set<(payload: never) => void>>();
  speak = vi.fn(async (_stepId: string, _text: string) => ({ durationMs: 10_000 }));
  cancel = vi.fn();
  on<E extends keyof NarrationEventMap>(
    event: E,
    callback: (payload: NarrationEventMap[E]) => void,
  ): () => void {
    const set = this.listeners.get(event) ?? new Set<(payload: never) => void>();
    set.add(callback as (payload: never) => void);
    this.listeners.set(event, set);
    return () => set.delete(callback as (payload: never) => void);
  }
  emit<E extends keyof NarrationEventMap>(event: E, payload: NarrationEventMap[E]): void {
    for (const listener of this.listeners.get(event) ?? []) listener(payload as never);
  }
}
describe('LessonPlayer synchronization and accessibility', () => {
  it('shows final frames and a visible transcript in reduced-motion mode', () => {
    render(<LessonPlayer lesson={newtonLesson} mode="whiteboard" reducedMotion />);
    expect(screen.getByRole('region', { name: 'Lesson transcript' })).toBeInTheDocument();
    expect(screen.queryByTestId('whiteboard-pen')).not.toBeInTheDocument();
  });
  it('supports keyboard step navigation', () => {
    render(<LessonPlayer lesson={newtonLesson} mode="explore" reducedMotion />);
    fireEvent.keyDown(screen.getByRole('region', { name: /lesson player/ }), { key: 'ArrowRight' });
    expect(screen.getByRole('heading', { name: 'Solve for acceleration' })).toBeInTheDocument();
  });
  it('does not display the next step or run past the visual boundary before slow narration ends', () => {
    const bus = new TestNarrationBus();
    const controller = new RafTimeline(
      newtonLesson,
      () => 1,
      () => {},
    );
    render(
      <LessonPlayer
        lesson={newtonLesson}
        mode="whiteboard"
        narrationBus={bus}
        controller={controller}
      />,
    );
    const timings = deriveLessonTiming(newtonLesson);
    act(() => controller.seek(timings[1]!.startMs + 100));
    expect(screen.getByRole('heading', { name: 'Identify the object' })).toBeInTheDocument();
    expect(controller.currentMs).toBe(timings[0]!.endMs);
    expect(controller.playing).toBe(false);
    act(() => bus.emit('end', { stepId: newtonLesson.steps[0]!.id }));
    expect(screen.getByRole('heading', { name: 'Solve for acceleration' })).toBeInTheDocument();
  });
  it('highlights narration word events', () => {
    const bus = new TestNarrationBus();
    render(<LessonPlayer lesson={newtonLesson} mode="explore" narrationBus={bus} />);
    act(() =>
      bus.emit('word', { stepId: newtonLesson.steps[0]!.id, word: 'kilogram', charIndex: 22 }),
    );
    expect(screen.getByText('kilogram', { selector: 'mark' })).toBeInTheDocument();
  });
});
describe('fixture renderer compatibility', () => {
  it('mounts both renderers for every valid fixture', () => {
    for (const lesson of lessonFixtures)
      for (const step of lesson.steps) {
        const explore = render(<ExploreRenderer step={step} elapsedMs={100_000} reducedMotion />);
        expect(explore.getByTestId('explore-renderer')).toBeInTheDocument();
        explore.unmount();
        const board = render(<WhiteboardRenderer step={step} elapsedMs={100_000} reducedMotion />);
        expect(board.getByTestId('whiteboard-renderer')).toBeInTheDocument();
        board.unmount();
      }
  });
});
