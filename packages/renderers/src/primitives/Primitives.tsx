import katex from 'katex';
import type { CSSProperties, ReactNode } from 'react';
import { jitterPoints, pointsToPath, type Point } from './jitter';

export interface SketchProps {
  sketch?: number;
  seed?: number;
}
const markerId = 'paper-clippy-arrowhead';

export function SvgDefs() {
  return (
    <defs>
      <marker id={markerId} markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
        <path d="M0,0 L8,4 L0,8 Z" fill="context-stroke" />
      </marker>
    </defs>
  );
}

export interface ShapeProps extends SketchProps {
  kind: 'rect' | 'circle';
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  cx?: number;
  cy?: number;
  r?: number;
  stroke?: string;
  fill?: string;
  strokeWidth?: number;
  label?: string;
}
export function Shape({
  kind,
  x = 0,
  y = 0,
  width = 40,
  height = 40,
  cx = 20,
  cy = 20,
  r = 18,
  stroke = '#17324d',
  fill = '#eef6ff',
  strokeWidth = 2,
  label,
  sketch = 0,
  seed = 1,
}: ShapeProps) {
  const amplitude = sketch * 2;
  const [point] = jitterPoints(
    [{ x: kind === 'rect' ? x : cx, y: kind === 'rect' ? y : cy }],
    amplitude,
    seed,
  );
  const centerX = kind === 'rect' ? point!.x + width / 2 : point!.x;
  const centerY = kind === 'rect' ? point!.y + height / 2 : point!.y;
  return (
    <g data-primitive="shape">
      {kind === 'rect' ? (
        <rect
          x={point!.x}
          y={point!.y}
          width={width}
          height={height}
          rx="5"
          stroke={stroke}
          fill={fill}
          strokeWidth={strokeWidth}
        />
      ) : (
        <circle
          cx={point!.x}
          cy={point!.y}
          r={r}
          stroke={stroke}
          fill={fill}
          strokeWidth={strokeWidth}
        />
      )}
      {label && (
        <text x={centerX} y={centerY} textAnchor="middle" dominantBaseline="middle" fill={stroke}>
          {label}
        </text>
      )}
    </g>
  );
}

export interface ArrowProps extends SketchProps {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  label?: string;
  color?: string;
  width?: number;
}
export function Arrow({
  x1,
  y1,
  x2,
  y2,
  label,
  color = '#c3423f',
  width = 3,
  sketch = 0,
  seed = 1,
}: ArrowProps) {
  const [start, end] = jitterPoints(
    [
      { x: x1, y: y1 },
      { x: x2, y: y2 },
    ],
    sketch * 2,
    seed,
  );
  return (
    <g data-primitive="arrow">
      <line
        x1={start!.x}
        y1={start!.y}
        x2={end!.x}
        y2={end!.y}
        stroke={color}
        strokeWidth={width}
        markerEnd={`url(#${markerId})`}
      />
      {label && (
        <text
          x={(start!.x + end!.x) / 2}
          y={(start!.y + end!.y) / 2 - 8}
          textAnchor="middle"
          fill={color}
        >
          {label}
        </text>
      )}
    </g>
  );
}

export interface AxesProps {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  color?: string;
  xLabel?: string;
  yLabel?: string;
}
export function Axes({
  x = 40,
  y = 250,
  width = 320,
  height = 210,
  color = '#53687e',
  xLabel = 'x',
  yLabel = 'y',
}: AxesProps) {
  const centerY = y - height / 2;
  return (
    <g data-primitive="axes" stroke={color} fill={color}>
      <line x1={x} y1={centerY} x2={x + width} y2={centerY} />
      <line x1={x + width / 2} y1={y - height} x2={x + width / 2} y2={y} />
      <text x={x + width - 8} y={centerY - 7} stroke="none">
        {xLabel}
      </text>
      <text x={x + width / 2 + 7} y={y - height + 12} stroke="none">
        {yLabel}
      </text>
    </g>
  );
}

export interface FunctionCurveProps extends SketchProps {
  points: readonly Point[];
  color?: string;
  width?: number;
}
export function FunctionCurve({
  points,
  color = '#2563eb',
  width = 3,
  sketch = 0,
  seed = 1,
}: FunctionCurveProps) {
  const path = pointsToPath(jitterPoints(points, sketch * 2, seed));
  return (
    <path
      data-primitive="curve"
      d={path}
      fill="none"
      stroke={color}
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
}

export interface GraphNode {
  id: string;
  x: number;
  y: number;
  label?: string;
}
export interface GraphEdge {
  from: string;
  to: string;
}
export function NodeGraph({
  nodes,
  edges,
  activeIds = [],
}: {
  nodes: readonly GraphNode[];
  edges: readonly GraphEdge[];
  activeIds?: readonly string[];
}) {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  return (
    <g data-primitive="graph">
      {edges.map((edge, index) => {
        const from = byId.get(edge.from);
        const to = byId.get(edge.to);
        return from && to ? (
          <line
            key={`${edge.from}-${edge.to}-${index}`}
            x1={from.x}
            y1={from.y}
            x2={to.x}
            y2={to.y}
            stroke="#8aa0b5"
            strokeWidth="2"
          />
        ) : null;
      })}
      {nodes.map((node) => (
        <g key={node.id}>
          <circle
            cx={node.x}
            cy={node.y}
            r="18"
            fill={activeIds.includes(node.id) ? '#fbbf24' : '#e6f1fb'}
            stroke="#17324d"
            strokeWidth="2"
          />
          <text x={node.x} y={node.y} textAnchor="middle" dominantBaseline="middle" fontSize="12">
            {node.label ?? node.id}
          </text>
        </g>
      ))}
    </g>
  );
}

export function Particles({
  points,
  color = '#7c3aed',
  radius = 4,
}: {
  points: readonly Point[];
  color?: string;
  radius?: number;
}) {
  return (
    <g data-primitive="particles">
      {points.map((point, index) => (
        <circle key={index} cx={point.x} cy={point.y} r={radius} fill={color} />
      ))}
    </g>
  );
}

export function Annotation({
  x,
  y,
  children,
  color = '#17324d',
}: {
  x: number;
  y: number;
  children: ReactNode;
  color?: string;
}) {
  return (
    <text data-primitive="annotation" x={x} y={y} fill={color} fontSize="16">
      {children}
    </text>
  );
}

export function KatexBlock({
  latex,
  display = true,
  className,
  style,
}: {
  latex: string;
  display?: boolean;
  className?: string;
  style?: CSSProperties;
}) {
  const html = katex.renderToString(latex, {
    displayMode: display,
    throwOnError: false,
    strict: 'ignore',
    trust: false,
  });
  return (
    <span
      data-primitive="katex"
      className={className}
      style={style}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
