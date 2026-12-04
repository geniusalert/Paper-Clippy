import type { LessonSpec } from '@paper-clippy/contract';
import { useMemo, useState } from 'react';
import { KatexBlock } from '../primitives';
import {
  evaluateModel,
  resolveControlValues,
  type ControlValues,
  type ModelResult,
} from './evaluators';

const rounded = (value: number): string => Number(value.toFixed(3)).toString();
export function modelReadout(result: ModelResult): string {
  switch (result.kind) {
    case 'linear_motion':
      return `a = ${rounded(result.acceleration)} m/s² · velocity ${rounded(result.finalVelocity)} m/s · position ${rounded(result.finalPosition)} m`;
    case 'projectile':
      return `range ${rounded(result.range)} m · flight time ${rounded(result.flightTime)} s · max height ${rounded(result.maxHeight)} m`;
    case 'function_plot':
      return `f(${rounded(result.selectedX)}) = ${rounded(result.selectedY)} · slope ${rounded(result.slope)}`;
    case 'algorithm_trace':
      return result.found
        ? `found at index ${result.index} in ${result.checks.length} checks`
        : `not found after ${result.checks.length} checks`;
    case 'graph_network':
      return `traversal: ${result.traversal.join(' → ') || 'empty'}`;
    case 'static_diagram':
      return 'Static diagram';
  }
}

function plotPath(points: ReadonlyArray<{ x: number; y: number }>, width = 360, height = 120) {
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  const minX = xs.length ? Math.min(...xs) : 0;
  const maxX = xs.length ? Math.max(...xs) : 1;
  const minY = ys.length ? Math.min(...ys) : 0;
  const maxY = ys.length ? Math.max(...ys) : 1;
  const project = (point: { x: number; y: number }) => ({
    x: 20 + ((point.x - minX) / Math.max(Number.EPSILON, maxX - minX)) * (width - 40),
    y: height - 15 - ((point.y - minY) / Math.max(Number.EPSILON, maxY - minY)) * (height - 30),
  });
  const d = points
    .map((point, index) => {
      const mapped = project(point);
      return `${index ? 'L' : 'M'} ${mapped.x.toFixed(2)} ${mapped.y.toFixed(2)}`;
    })
    .join(' ');
  return { d, project };
}

export function ModelVisualization({ result }: { result: ModelResult }) {
  if (result.kind === 'static_diagram')
    return (
      <div className="model-visualization" data-model-kind={result.kind}>
        Static diagram
      </div>
    );
  if (result.kind === 'linear_motion') {
    const blockX = 155 + Math.max(-110, Math.min(110, result.finalPosition * 4));
    const arrowEnd = 200 + Math.max(-120, Math.min(120, result.force * 3));
    return (
      <div className="model-visualization" data-model-kind={result.kind}>
        <svg viewBox="0 0 400 120" role="img" aria-label="Live linear motion diagram">
          <defs>
            <marker
              id="model-arrow"
              markerWidth="8"
              markerHeight="8"
              refX="7"
              refY="4"
              orient="auto"
            >
              <path d="M0,0 L8,4 L0,8 Z" fill="#c3423f" />
            </marker>
          </defs>
          <line x1="25" y1="91" x2="375" y2="91" stroke="#8aa0b5" />
          <rect
            data-testid="model-block"
            x={blockX}
            y="52"
            width="70"
            height="38"
            rx="5"
            fill="#eef6ff"
            stroke="#17324d"
          />
          <text x={blockX + 35} y="75" textAnchor="middle">
            {rounded(result.mass)} kg
          </text>
          <line
            x1="200"
            y1="42"
            x2={arrowEnd}
            y2="42"
            stroke="#c3423f"
            strokeWidth="3"
            markerEnd="url(#model-arrow)"
          />
          <text x="200" y="25" textAnchor="middle">
            {rounded(result.force)} N
          </text>
        </svg>
        <KatexBlock
          latex={`a=\\frac{F}{m}=\\frac{${rounded(result.force)}}{${rounded(result.mass)}}=${rounded(result.acceleration)}\\,m/s^2`}
          display={false}
        />
      </div>
    );
  }
  if (result.kind === 'projectile') {
    const plot = plotPath(result.trajectory);
    return (
      <div className="model-visualization" data-model-kind={result.kind}>
        <svg viewBox="0 0 360 120" role="img" aria-label="Live projectile trajectory">
          <line x1="15" y1="105" x2="345" y2="105" stroke="#8aa0b5" />
          <path
            data-testid="model-trajectory"
            d={plot.d}
            fill="none"
            stroke="#2563eb"
            strokeWidth="3"
          />
        </svg>
        <KatexBlock
          latex={`R=\\frac{v^2\\sin(2\\theta)}{g}=${rounded(result.range)}\\,m`}
          display={false}
        />
      </div>
    );
  }
  if (result.kind === 'function_plot') {
    const plot = plotPath(result.points);
    const selected = plot.project({ x: result.selectedX, y: result.selectedY });
    const halfWidth = 42;
    return (
      <div className="model-visualization" data-model-kind={result.kind}>
        <svg viewBox="0 0 360 120" role="img" aria-label="Live function and tangent diagram">
          <path
            data-testid="model-function"
            d={plot.d}
            fill="none"
            stroke="#2563eb"
            strokeWidth="3"
          />
          <line
            x1={selected.x - halfWidth}
            y1={selected.y + result.slope * halfWidth * 0.25}
            x2={selected.x + halfWidth}
            y2={selected.y - result.slope * halfWidth * 0.25}
            stroke="#c3423f"
            strokeWidth="2"
          />
          <circle
            data-testid="model-selected-point"
            cx={selected.x}
            cy={selected.y}
            r="5"
            fill="#f59e0b"
          />
        </svg>
        <KatexBlock
          latex={`f(${rounded(result.selectedX)})=${rounded(result.selectedY)},\\quad f'(${rounded(result.selectedX)})=${rounded(result.slope)}`}
          display={false}
        />
      </div>
    );
  }
  if (result.kind === 'algorithm_trace') {
    const cellWidth = 340 / Math.max(1, result.values.length);
    const active = result.checks.at(-1);
    return (
      <div className="model-visualization" data-model-kind={result.kind}>
        <svg viewBox="0 0 360 90" role="img" aria-label="Live algorithm trace">
          {result.values.map((value, index) => (
            <g key={index}>
              <rect
                data-active={index === active}
                x={10 + index * cellWidth}
                y="20"
                width={cellWidth - 3}
                height="42"
                fill={index === active ? '#fbbf24' : '#eef6ff'}
                stroke="#17324d"
              />
              <text x={10 + index * cellWidth + (cellWidth - 3) / 2} y="46" textAnchor="middle">
                {value}
              </text>
            </g>
          ))}
        </svg>
        <KatexBlock latex={`T(n)\\le ${result.theoreticalMax}`} display={false} />
      </div>
    );
  }
  const nodePositions = new Map(
    result.nodes.map((node, index) => [
      node,
      { x: 35 + (index % 3) * 140, y: 28 + Math.floor(index / 3) * 58 },
    ]),
  );
  return (
    <div className="model-visualization" data-model-kind={result.kind}>
      <svg viewBox="0 0 360 120" role="img" aria-label="Live graph traversal">
        {result.edges.map((edge, index) => {
          const from = nodePositions.get(edge.from);
          const to = nodePositions.get(edge.to);
          return from && to ? (
            <line key={index} x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke="#8aa0b5" />
          ) : null;
        })}
        {result.nodes.map((node) => {
          const point = nodePositions.get(node)!;
          return (
            <g key={node}>
              <circle
                cx={point.x}
                cy={point.y}
                r="16"
                fill={result.traversal.includes(node) ? '#fbbf24' : '#eef6ff'}
                stroke="#17324d"
              />
              <text x={point.x} y={point.y} textAnchor="middle" dominantBaseline="middle">
                {node}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function ModelControls({
  model,
  values: controlledValues,
  onChange,
}: {
  model: LessonSpec['model'];
  values?: ControlValues;
  onChange?: (values: ControlValues) => void;
}) {
  const [internalValues, setInternalValues] = useState<ControlValues>(() =>
    resolveControlValues(model.controls),
  );
  const values = resolveControlValues(model.controls, controlledValues ?? internalValues);
  const result = useMemo(() => evaluateModel(model, values), [model, values]);
  const update = (id: string, value: number) => {
    const next = resolveControlValues(model.controls, { ...values, [id]: value });
    if (!controlledValues) setInternalValues(next);
    onChange?.(next);
  };
  return (
    <section aria-label="Interactive model controls" className="model-controls">
      {model.controls.map((control) => (
        <label key={control.id}>
          {control.label}:{' '}
          <output>
            {rounded(values[control.id] ?? control.default)} {control.unit}
          </output>
          <input
            aria-label={control.label}
            type="range"
            min={control.min}
            max={control.max}
            step={control.step}
            value={values[control.id]}
            onChange={(event) => update(control.id, Number(event.currentTarget.value))}
          />
        </label>
      ))}
      <ModelVisualization result={result} />
      <output aria-live="polite" className="model-readout">
        {modelReadout(result)}
      </output>
    </section>
  );
}
