import type { BoardStroke, LessonStep } from '@paper-clippy/contract';
import {
  KatexBlock,
  jitterPoints,
  pointsToPath,
  seededRandom,
  SvgDefs,
  type Point,
} from '../primitives';
export interface WhiteboardRendererProps {
  step: LessonStep;
  elapsedMs: number;
  reducedMotion?: boolean;
  seed?: number;
}
interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}
const numberGeom = (stroke: BoardStroke, key: string, fallback: number): number => {
  const value = Number(stroke.geom[key]);
  return Number.isFinite(value) ? value : fallback;
};
const stringGeom = (stroke: BoardStroke, key: string, fallback: string): string =>
  typeof stroke.geom[key] === 'string' ? (stroke.geom[key] as string) : fallback;
const pointGeom = (stroke: BoardStroke): Point[] => {
  const value = stroke.geom.points;
  return Array.isArray(value)
    ? value
        .filter(
          (point): point is [number, number] =>
            Array.isArray(point) && point.length === 2 && point.every(Number.isFinite),
        )
        .map(([x, y]) => ({ x, y }))
    : [];
};
export const strokeProgress = (stroke: BoardStroke, elapsedMs: number): number =>
  stroke.drawMs === 0
    ? Number(elapsedMs >= stroke.delayMs)
    : Math.min(1, Math.max(0, (elapsedMs - stroke.delayMs) / stroke.drawMs));
function boundsFor(points: readonly Point[]): Bounds {
  return {
    minX: Math.min(...points.map((point) => point.x)),
    minY: Math.min(...points.map((point) => point.y)),
    maxX: Math.max(...points.map((point) => point.x)),
    maxY: Math.max(...points.map((point) => point.y)),
  };
}
function boundedJitter(points: readonly Point[], amplitude: number, seed: number): Point[] {
  if (!points.length || amplitude <= 0) return [...points];
  const bounds = boundsFor(points);
  return jitterPoints(points, amplitude, seed).map((point) => ({
    x: Math.min(bounds.maxX, Math.max(bounds.minX, point.x)),
    y: Math.min(bounds.maxY, Math.max(bounds.minY, point.y)),
  }));
}
function circlePoints(cx: number, cy: number, radius: number): Point[] {
  return Array.from({ length: 49 }, (_, index) => {
    const angle = (index / 48) * Math.PI * 2;
    return { x: cx + Math.cos(angle) * radius, y: cy + Math.sin(angle) * radius };
  });
}
function drawablePoints(stroke: BoardStroke, seed: number): Point[] {
  const amplitude = stroke.style.sketch * 2;
  if (stroke.kind === 'line' || stroke.kind === 'arrow')
    return boundedJitter(
      [
        { x: numberGeom(stroke, 'x1', 20), y: numberGeom(stroke, 'y1', 20) },
        { x: numberGeom(stroke, 'x2', 380), y: numberGeom(stroke, 'y2', 280) },
      ],
      amplitude,
      seed,
    );
  if (stroke.kind === 'curve') return boundedJitter(pointGeom(stroke), amplitude, seed);
  if (stroke.kind === 'rect') {
    const x = numberGeom(stroke, 'x', 20);
    const y = numberGeom(stroke, 'y', 20);
    const width = numberGeom(stroke, 'width', 80);
    const height = numberGeom(stroke, 'height', 50);
    return boundedJitter(
      [
        { x, y },
        { x: x + width, y },
        { x: x + width, y: y + height },
        { x, y: y + height },
        { x, y },
      ],
      amplitude,
      seed,
    );
  }
  if (stroke.kind === 'circle')
    return boundedJitter(
      circlePoints(
        numberGeom(stroke, 'cx', 100),
        numberGeom(stroke, 'cy', 100),
        numberGeom(stroke, 'r', 20),
      ),
      amplitude,
      seed,
    );
  return [];
}
function strokePath(stroke: BoardStroke, seed: number): string {
  if (stroke.kind === 'path') return stringGeom(stroke, 'd', '');
  const points = drawablePoints(stroke, seed);
  if (points.length) return pointsToPath(points);
  if (stroke.kind === 'axes') {
    const x = numberGeom(stroke, 'x', 40);
    const y = numberGeom(stroke, 'y', 250);
    const width = numberGeom(stroke, 'width', 320);
    const height = numberGeom(stroke, 'height', 210);
    return `M ${x} ${y - height / 2} H ${x + width} M ${x + width / 2} ${y - height} V ${y}`;
  }
  return '';
}
function pointAlong(points: readonly Point[], progress: number): Point {
  if (!points.length) return { x: 0, y: 0 };
  if (points.length === 1) return points[0]!;
  const lengths = points
    .slice(1)
    .map((point, index) => Math.hypot(point.x - points[index]!.x, point.y - points[index]!.y));
  const target = lengths.reduce((sum, length) => sum + length, 0) * progress;
  let passed = 0;
  for (let index = 0; index < lengths.length; index += 1) {
    const length = lengths[index]!;
    if (passed + length >= target) {
      const ratio = length ? (target - passed) / length : 0;
      const from = points[index]!;
      const to = points[index + 1]!;
      return { x: from.x + (to.x - from.x) * ratio, y: from.y + (to.y - from.y) * ratio };
    }
    passed += length;
  }
  return points.at(-1)!;
}
function penPosition(stroke: BoardStroke, progress: number, seed: number): Point {
  const points = drawablePoints(stroke, seed);
  if (points.length) return pointAlong(points, progress);
  if (stroke.kind === 'axes') {
    const x = numberGeom(stroke, 'x', 40);
    const y = numberGeom(stroke, 'y', 250);
    const width = numberGeom(stroke, 'width', 320);
    const height = numberGeom(stroke, 'height', 210);
    return progress < 0.5
      ? { x: x + width * progress * 2, y: y - height / 2 }
      : { x: x + width / 2, y: y - height + height * (progress - 0.5) * 2 };
  }
  return {
    x: numberGeom(stroke, 'x', numberGeom(stroke, 'x1', 20)),
    y: numberGeom(stroke, 'y', numberGeom(stroke, 'y1', 20)),
  };
}
function strokeBounds(stroke: BoardStroke): Bounds {
  const points = drawablePoints(stroke, 1);
  if (points.length) return boundsFor(points);
  const x = numberGeom(stroke, 'x', numberGeom(stroke, 'x1', numberGeom(stroke, 'cx', 0)));
  const y = numberGeom(stroke, 'y', numberGeom(stroke, 'y1', numberGeom(stroke, 'cy', 0)));
  const width = numberGeom(stroke, 'width', Math.abs(numberGeom(stroke, 'x2', x) - x));
  const height = numberGeom(stroke, 'height', Math.abs(numberGeom(stroke, 'y2', y) - y));
  const radius = numberGeom(stroke, 'r', 0);
  return {
    minX: x - radius,
    minY: y - radius,
    maxX: x + width + radius,
    maxY: y + height + radius,
  };
}
export function WhiteboardRenderer({
  step,
  elapsedMs,
  reducedMotion = false,
  seed = 731,
}: WhiteboardRendererProps) {
  const effectiveMs = reducedMotion ? Number.POSITIVE_INFINITY : elapsedMs;
  const active = step.board.strokes
    .map((stroke, index) => ({ stroke, index, progress: strokeProgress(stroke, effectiveMs) }))
    .filter((item) => item.progress > 0);
  const lastCompletedErase = active.reduce(
    (last, item) => (item.stroke.erase && item.progress >= 1 ? item.index : last),
    -1,
  );
  const [viewX, viewY, viewWidth, viewHeight] = step.board.viewBox;
  const overflowItem = active.find(({ stroke }) => {
    const box = strokeBounds(stroke);
    return (
      box.minX < viewX ||
      box.minY < viewY ||
      box.maxX > viewX + viewWidth ||
      box.maxY > viewY + viewHeight
    );
  });
  const overflowStart = Math.max(0, active.length - 10, overflowItem?.index ?? 0);
  const visibleFrom = Math.max(lastCompletedErase + 1, overflowStart);
  const visible = active.filter((item) => item.index >= visibleFrom);
  const currentDrawable = [...visible]
    .reverse()
    .find(
      (item) =>
        !item.stroke.erase && !['text', 'latex'].includes(item.stroke.kind) && item.progress < 1,
    );
  return (
    <div className="whiteboard-renderer" data-testid="whiteboard-renderer">
      <svg
        viewBox={step.board.viewBox.join(' ')}
        width="400"
        height="300"
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={`Whiteboard: ${step.title}`}
        style={{ width: '100%', height: 'auto', background: '#fffdf8' }}
      >
        <SvgDefs />
        <rect x={viewX} y={viewY} width={viewWidth} height={viewHeight} fill="#fffdf8" />
        {overflowStart > 0 && (
          <metadata data-overflow-wiped={overflowStart}>
            Oldest strokes hidden to preserve readable scale.
          </metadata>
        )}
        {visible.map(({ stroke, index, progress }) => {
          if (stroke.erase)
            return (
              <rect
                key={index}
                data-stroke-index={index}
                data-erase="true"
                data-progress={progress.toFixed(3)}
                x={numberGeom(stroke, 'x', viewX)}
                y={numberGeom(stroke, 'y', viewY)}
                width={numberGeom(stroke, 'width', viewWidth) * progress}
                height={numberGeom(stroke, 'height', viewHeight)}
                fill="#fffdf8"
                opacity="0.96"
              />
            );
          if (stroke.kind === 'text')
            return (
              <text
                key={index}
                data-stroke-index={index}
                x={numberGeom(stroke, 'x', 20)}
                y={numberGeom(stroke, 'y', 30)}
                fill={stroke.style.color}
                fontSize={stroke.style.fontSize ?? 17}
                opacity={progress}
              >
                {stringGeom(stroke, 'text', '')}
              </text>
            );
          if (stroke.kind === 'latex')
            return (
              <foreignObject
                key={index}
                data-stroke-index={index}
                x={numberGeom(stroke, 'x', 20)}
                y={numberGeom(stroke, 'y', 30)}
                width="300"
                height="70"
                opacity={progress}
              >
                <div style={{ color: stroke.style.color }}>
                  <KatexBlock latex={stringGeom(stroke, 'latex', '')} display={false} />
                </div>
              </foreignObject>
            );
          const path = strokePath(stroke, seed + index);
          const widthNoise = (seededRandom(seed + index)() - 0.5) * stroke.style.sketch * 0.6;
          return (
            <path
              key={index}
              data-stroke-index={index}
              data-progress={progress.toFixed(3)}
              d={path}
              fill={stroke.style.fill ?? 'none'}
              stroke={stroke.style.color}
              strokeWidth={Math.max(0.5, stroke.style.width + widthNoise)}
              strokeLinecap="round"
              strokeLinejoin="round"
              markerEnd={stroke.kind === 'arrow' ? 'url(#paper-clippy-arrowhead)' : undefined}
              pathLength="1000"
              strokeDasharray="1000"
              strokeDashoffset={1000 * (1 - progress)}
            />
          );
        })}
        {currentDrawable &&
          (() => {
            const pen = penPosition(
              currentDrawable.stroke,
              currentDrawable.progress,
              seed + currentDrawable.index,
            );
            return (
              <g
                data-testid="whiteboard-pen"
                data-stroke-index-active={currentDrawable.index}
                transform={`translate(${pen.x} ${pen.y}) rotate(-25)`}
              >
                <path d="M -4 -18 L 4 -18 L 3 3 L 0 9 L -3 3 Z" fill="#f6c453" stroke="#5b4636" />
                <circle cx="0" cy="9" r="2" fill="#222" />
              </g>
            );
          })()}
      </svg>
    </div>
  );
}
