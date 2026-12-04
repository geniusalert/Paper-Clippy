import type { LessonSpec, TimelineSnapshot } from '@paper-clippy/contract';
import { useEffect, useMemo, useState } from 'react';
import { RafTimeline } from './timeline';

export function useTimeline(lesson: LessonSpec): {
  controller: RafTimeline;
  snapshot: TimelineSnapshot;
} {
  const controller = useMemo(() => new RafTimeline(lesson), [lesson]);
  const [snapshot, setSnapshot] = useState<TimelineSnapshot>({
    currentMs: 0,
    currentStepId: lesson.steps[0]?.id ?? '',
    playing: false,
    speed: 1,
  });
  useEffect(() => {
    const unsubscribe = controller.onTimeChange(setSnapshot);
    return () => {
      unsubscribe();
      controller.destroy();
    };
  }, [controller]);
  return { controller, snapshot };
}
