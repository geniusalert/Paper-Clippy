import type {
  LessonSpec,
  NarrationBus,
  TimelineController,
  TimelineSnapshot,
} from '@paper-clippy/contract';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useState, type KeyboardEvent } from 'react';
import { ExploreRenderer } from '../explore/ExploreRenderer';
import { ModelControls } from '../models';
import { deriveLessonTiming, RafTimeline } from '../timeline';
import { WhiteboardRenderer } from '../whiteboard/WhiteboardRenderer';
export type LessonMode = 'explore' | 'whiteboard';
export interface LessonPlayerProps {
  lesson: LessonSpec;
  mode: LessonMode;
  narrationBus?: NarrationBus;
  controller?: TimelineController;
  reducedMotion?: boolean;
}
function usePrefersReducedMotion(explicit?: boolean): boolean {
  const [preferred, setPreferred] = useState(
    () =>
      typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  useEffect(() => {
    if (explicit !== undefined || typeof matchMedia !== 'function') return;
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    const listener = () => setPreferred(media.matches);
    media.addEventListener('change', listener);
    return () => media.removeEventListener('change', listener);
  }, [explicit]);
  return explicit ?? preferred;
}
function NarrationText({ text, word }: { text: string; word: string }) {
  if (!word) return <>{text}</>;
  const index = text.toLocaleLowerCase().indexOf(word.toLocaleLowerCase());
  return index < 0 ? (
    <>{text}</>
  ) : (
    <>
      {text.slice(0, index)}
      <mark>{text.slice(index, index + word.length)}</mark>
      {text.slice(index + word.length)}
    </>
  );
}
export function LessonPlayer({
  lesson,
  mode,
  narrationBus,
  controller: suppliedController,
  reducedMotion: explicitReducedMotion,
}: LessonPlayerProps) {
  const ownedController = useMemo(() => new RafTimeline(lesson), [lesson]);
  const controller = suppliedController ?? ownedController;
  const timings = useMemo(() => deriveLessonTiming(lesson), [lesson]);
  const [snapshot, setSnapshot] = useState<TimelineSnapshot>({
    currentMs: controller.currentMs,
    currentStepId: controller.currentStepId,
    playing: controller.playing,
    speed: controller.speed,
  });
  const [narratedStepId, setNarratedStepId] = useState(lesson.steps[0]?.id ?? '');
  const [spokenWord, setSpokenWord] = useState('');
  const [narrationSync, setNarrationSync] = useState(Boolean(narrationBus));
  const reducedMotion = usePrefersReducedMotion(explicitReducedMotion);
  useEffect(() => controller.onTimeChange(setSnapshot), [controller]);
  useEffect(
    () => () => {
      if (!suppliedController) ownedController.destroy();
    },
    [ownedController, suppliedController],
  );
  useEffect(() => {
    setNarratedStepId(lesson.steps[0]?.id ?? '');
    setSpokenWord('');
    setNarrationSync(Boolean(narrationBus));
    controller.seek(0);
  }, [controller, lesson, narrationBus]);
  useEffect(() => {
    if (!narrationBus || !narrationSync) return;
    const step = lesson.steps.find((candidate) => candidate.id === narratedStepId);
    if (!step) return;
    const index = lesson.steps.findIndex((candidate) => candidate.id === step.id);
    const timing = timings[index];
    if (!timing) return;
    let disposed = false;
    const finish = () => {
      if (disposed) return;
      controller.seek(timing.endMs);
      const next = lesson.steps[index + 1];
      if (next) {
        const nextTiming = timings[index + 1];
        if (nextTiming) controller.seek(nextTiming.startMs);
        setNarratedStepId(next.id);
        controller.play();
      } else controller.pause();
    };
    const offWord = narrationBus.on('word', (event) => {
      if (event.stepId === step.id) setSpokenWord(event.word);
    });
    const offEnd = narrationBus.on('end', (event) => {
      if (event.stepId === step.id) finish();
    });
    const offPause = narrationBus.on('pause', (event) => {
      if (!event.stepId || event.stepId === step.id) controller.pause();
    });
    const offResume = narrationBus.on('resume', (event) => {
      if ((!event.stepId || event.stepId === step.id) && controller.currentMs < timing.endMs)
        controller.play();
    });
    setSpokenWord('');
    if (controller.currentMs < timing.startMs || controller.currentMs >= timing.endMs)
      controller.seek(timing.startMs);
    controller.play();
    void narrationBus.speak(step.id, step.narration).catch(() => {
      if (!disposed) {
        setNarrationSync(false);
        controller.play();
      }
    });
    return () => {
      disposed = true;
      offWord();
      offEnd();
      offPause();
      offResume();
      narrationBus.cancel();
    };
  }, [controller, lesson, narratedStepId, narrationBus, narrationSync, timings]);
  const displayStepId = narrationBus && narrationSync ? narratedStepId : snapshot.currentStepId;
  const stepIndex = Math.max(
    0,
    lesson.steps.findIndex((step) => step.id === displayStepId),
  );
  const step = lesson.steps[stepIndex]!;
  const timing = timings[stepIndex]!;
  useEffect(() => {
    if (narrationBus && narrationSync && snapshot.currentMs >= timing.endMs && snapshot.playing) {
      controller.seek(timing.endMs);
      controller.pause();
    }
  }, [controller, narrationBus, narrationSync, snapshot.currentMs, snapshot.playing, timing]);
  const elapsedMs = reducedMotion
    ? timing.durationMs
    : Math.min(timing.durationMs, Math.max(0, snapshot.currentMs - timing.startMs));
  const goToStep = (index: number) => {
    const targetIndex = Math.min(lesson.steps.length - 1, Math.max(0, index));
    const target = timings[targetIndex];
    if (!target) return;
    narrationBus?.cancel();
    setNarratedStepId(target.id);
    controller.seek(target.startMs);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    let target: number | null = null;
    if (event.key === 'ArrowLeft') target = stepIndex - 1;
    if (event.key === 'ArrowRight') target = stepIndex + 1;
    if (event.key === 'Home') target = 0;
    if (event.key === 'End') target = lesson.steps.length - 1;
    if (target !== null) {
      event.preventDefault();
      goToStep(target);
    }
  };
  const supportsWaapi =
    !reducedMotion &&
    typeof Element !== 'undefined' &&
    typeof Element.prototype.animate === 'function';
  return (
    <section
      className="lesson-player"
      tabIndex={0}
      onKeyDown={onKeyDown}
      aria-label={`${lesson.concept} lesson player`}
      aria-keyshortcuts="ArrowLeft ArrowRight Home End"
    >
      <div className="sr-live" aria-live="polite" aria-atomic="true">
        Step {stepIndex + 1} of {lesson.steps.length}: {step.title}
      </div>
      <header>
        <h2>{step.title}</h2>
        <p className="narration" aria-current="step">
          <NarrationText text={step.narration} word={spokenWord} />
        </p>
      </header>
      <AnimatePresence initial={false} mode="wait">
        <motion.div
          key={`${mode}-${step.id}`}
          initial={supportsWaapi ? { opacity: 0 } : false}
          animate={{ opacity: 1 }}
          exit={supportsWaapi ? { opacity: 0 } : { opacity: 1 }}
          transition={{ duration: supportsWaapi ? 0.18 : 0 }}
          data-step-frame={step.id}
        >
          {mode === 'explore' ? (
            <>
              <ExploreRenderer
                step={step}
                model={lesson.model}
                elapsedMs={elapsedMs}
                reducedMotion={reducedMotion}
              />
              <ModelControls model={lesson.model} />
            </>
          ) : (
            <WhiteboardRenderer step={step} elapsedMs={elapsedMs} reducedMotion={reducedMotion} />
          )}
        </motion.div>
      </AnimatePresence>
      {reducedMotion && (
        <section aria-label="Lesson transcript" className="lesson-transcript">
          <h3>Transcript</h3>
          {lesson.steps.map((item) => (
            <p key={item.id}>
              <strong>{item.title}:</strong> {item.narration}
            </p>
          ))}
        </section>
      )}
    </section>
  );
}
