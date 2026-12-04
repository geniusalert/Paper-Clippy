import { lessonFixtures, type TimelineSnapshot } from '@paper-clippy/contract';
import { LessonPlayer, RafTimeline, type LessonMode } from '@paper-clippy/renderers';
import { useEffect, useMemo, useState } from 'react';
import { Gallery } from './Gallery';
import { MockNarrationBus } from './mock-narration';
type Tab = LessonMode | 'gallery';
export function App() {
  const [lessonId, setLessonId] = useState(lessonFixtures[0].id);
  const [tab, setTab] = useState<Tab>('explore');
  const lesson = lessonFixtures.find((candidate) => candidate.id === lessonId) ?? lessonFixtures[0];
  const controller = useMemo(() => new RafTimeline(lesson), [lesson]);
  const narration = useMemo(() => new MockNarrationBus(), [lesson]);
  const [snapshot, setSnapshot] = useState<TimelineSnapshot>({
    currentMs: 0,
    currentStepId: lesson.steps[0]!.id,
    playing: false,
    speed: 1,
  });
  useEffect(() => controller.onTimeChange(setSnapshot), [controller]);
  useEffect(
    () => () => {
      narration.cancel();
      controller.destroy();
    },
    [controller, narration],
  );
  const togglePlayback = () => {
    if (snapshot.playing) narration.pause();
    else narration.resume();
  };
  return (
    <main>
      <header className="app-header">
        <div>
          <p className="eyebrow">Paper Clippy</p>
          <h1>Renderer harness</h1>
          <p>Frozen fixtures, native SVG, deterministic timelines, no backend.</p>
        </div>
        <label>
          Lesson
          <select value={lesson.id} onChange={(event) => setLessonId(event.currentTarget.value)}>
            {lessonFixtures.map((fixture) => (
              <option key={fixture.id} value={fixture.id}>
                {fixture.concept}
              </option>
            ))}
          </select>
        </label>
      </header>
      <nav className="tabs" aria-label="Renderer modes">
        {(['explore', 'whiteboard', 'gallery'] as const).map((item) => (
          <button key={item} aria-pressed={tab === item} onClick={() => setTab(item)}>
            {item === 'whiteboard' ? 'Whiteboard' : item[0]!.toUpperCase() + item.slice(1)}
          </button>
        ))}
      </nav>
      <section className="canvas-shell">
        {tab === 'gallery' ? (
          <Gallery />
        ) : (
          <LessonPlayer
            lesson={lesson}
            mode={tab}
            narrationBus={narration}
            controller={controller}
          />
        )}
      </section>
      {tab !== 'gallery' && (
        <section className="debug-bar" aria-label="Timeline debug controls">
          <button onClick={togglePlayback}>{snapshot.playing ? 'Pause' : 'Play'}</button>
          <input
            aria-label="Timeline position"
            type="range"
            min="0"
            max={controller.totalMs}
            step="1"
            value={snapshot.currentMs}
            onChange={(event) => controller.seek(Number(event.currentTarget.value))}
          />
          <output>
            {Math.round(snapshot.currentMs)} / {controller.totalMs} ms
          </output>
          <label>
            Speed
            <select
              value={snapshot.speed}
              onChange={(event) => controller.setSpeed(Number(event.currentTarget.value))}
            >
              <option value="0.5">0.5×</option>
              <option value="1">1×</option>
              <option value="2">2×</option>
            </select>
          </label>
          <strong>Step: {snapshot.currentStepId}</strong>
        </section>
      )}
    </main>
  );
}
