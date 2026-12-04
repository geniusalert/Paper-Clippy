import type { ExploreAction, LessonSpec, LessonStep } from '@paper-clippy/contract';
import { motion } from 'motion/react';
import type { ReactNode } from 'react';
import { resolveFunctionPlot } from '../models';
import {
  Annotation,
  Arrow,
  Axes,
  FunctionCurve,
  KatexBlock,
  NodeGraph,
  Shape,
  SvgDefs,
  type GraphNode,
} from '../primitives';
import { JsxGraphCanvas } from './JsxGraphCanvas';

export interface ExploreRendererProps {
  step: LessonStep;
  model?: LessonSpec['model'];
  elapsedMs: number;
  reducedMotion?: boolean;
}
type RuntimeAction =
  | ExploreAction
  | { kind: string; target: string; props?: Record<string, unknown>; durationMs?: number };
const numberProp = (props: Record<string, unknown>, key: string, fallback: number): number => {
  const value = Number(props[key]);
  return Number.isFinite(value) ? value : fallback;
};
const stringProp = (props: Record<string, unknown>, key: string, fallback: string): string =>
  typeof props[key] === 'string' ? (props[key] as string) : fallback;
const progressAt = (elapsed: number, start: number, duration: number, reduced: boolean): number =>
  reduced ? 1 : Math.min(1, Math.max(0, (elapsed - start) / Math.max(1, duration)));

function functionPoints(
  functionId: string,
  xMin: number,
  xMax: number,
): Array<{ x: number; y: number }> {
  try {
    const evaluate = resolveFunctionPlot(functionId);
    return Array.from({ length: 65 }, (_, index) => {
      const x = xMin + ((xMax - xMin) * index) / 64;
      return { x, y: evaluate(x) };
    }).filter((point) => Number.isFinite(point.y));
  } catch {
    return [];
  }
}

function screenPoints(
  values: Array<{ x: number; y: number }>,
  xMin: number,
  xMax: number,
): Array<{ x: number; y: number }> {
  const yValues = values.map((point) => point.y);
  const minY = yValues.length ? Math.min(...yValues) : 0;
  const maxY = yValues.length ? Math.max(...yValues) : 1;
  const rangeY = Math.max(1, maxY - minY);
  return values.map((point) => ({
    x: 45 + ((point.x - xMin) / Math.max(1, xMax - xMin)) * 310,
    y: 250 - ((point.y - minY) / rangeY) * 210,
  }));
}

function graphData(
  props: Record<string, unknown>,
  model?: LessonSpec['model'],
): { nodes: GraphNode[]; edges: Array<{ from: string; to: string }> } {
  const modelNodes =
    model?.kind === 'graph_network'
      ? String(model.params.nodes ?? '')
          .split(',')
          .map((value) => value.trim())
          .filter(Boolean)
      : [];
  const rawNodes = modelNodes.length
    ? modelNodes
    : Array.isArray(props.nodes)
      ? props.nodes
      : ['x₁', 'x₂', 'h₁', 'h₂', 'y'];
  const nodes = rawNodes.map((value, index) => ({
    id: String(value),
    x: 60 + (index % 3) * 135,
    y: 70 + Math.floor(index / 3) * 130,
  }));
  const modelEdges =
    model?.kind === 'graph_network'
      ? String(model.params.edges ?? '')
          .split(',')
          .map((value) => value.split(':'))
          .filter((value) => value.length === 2)
      : [];
  const requestedEdges = modelEdges.length
    ? modelEdges
    : Array.isArray(props.edges)
      ? props.edges
      : [];
  const edges = requestedEdges.flatMap((value) =>
    Array.isArray(value) && value.length === 2
      ? [{ from: String(value[0]), to: String(value[1]) }]
      : [],
  );
  return {
    nodes,
    edges: edges.length
      ? edges
      : nodes.slice(1).map((node, index) => ({ from: nodes[index]!.id, to: node.id })),
  };
}

function highlightedLatex(latex: string, term: string): string {
  if (!term || !latex.includes(term)) return latex;
  return latex.replace(term, `\\color{#c3423f}{${term}}`);
}

function ActionGroup({
  progress,
  reducedMotion,
  children,
}: {
  progress: number;
  reducedMotion: boolean;
  children: ReactNode;
}) {
  const supportsWaapi =
    !reducedMotion &&
    typeof Element !== 'undefined' &&
    typeof Element.prototype.animate === 'function';
  return (
    <motion.g
      initial={false}
      animate={{ opacity: progress }}
      transition={{ duration: supportsWaapi ? 0.18 : 0, ease: 'linear' }}
      data-motion-transition={supportsWaapi ? 'enabled' : 'deterministic'}
    >
      {children}
    </motion.g>
  );
}

export function ExploreRenderer({
  step,
  model,
  elapsedMs,
  reducedMotion = false,
}: ExploreRendererProps) {
  let startMs = 0;
  return (
    <div className="explore-renderer" data-testid="explore-renderer">
      <svg
        viewBox="0 0 400 300"
        role="img"
        aria-label={`Explore: ${step.title}`}
        style={{ width: '100%', maxHeight: 420 }}
      >
        <SvgDefs />
        {(step.explore.actions as RuntimeAction[]).map((action, index) => {
          const props = action.props ?? {};
          const durationMs = Math.max(0, action.durationMs ?? 0);
          const actionStart = startMs;
          startMs += durationMs;
          const progress = progressAt(elapsedMs, actionStart, durationMs, reducedMotion);
          if (progress <= 0) return null;
          const content = (() => {
            switch (action.kind) {
              case 'introduce_object':
                if (Array.isArray(props.values))
                  return (
                    <>
                      {props.values.map((value, itemIndex) => (
                        <Shape
                          key={itemIndex}
                          kind="rect"
                          x={20 + itemIndex * 45}
                          y={120}
                          width={40}
                          height={42}
                          label={String(value)}
                          seed={index * 100 + itemIndex}
                        />
                      ))}
                    </>
                  );
                if (props.graph) {
                  const graph = graphData(props, model);
                  return (
                    <JsxGraphCanvas
                      kind="network"
                      nodes={graph.nodes}
                      edges={graph.edges}
                      reducedMotion={reducedMotion}
                    >
                      <NodeGraph {...graph} />
                    </JsxGraphCanvas>
                  );
                }
                return (
                  <Shape
                    kind="rect"
                    x={numberProp(props, 'x', 145)}
                    y={numberProp(props, 'y', 115)}
                    width={numberProp(props, 'width', 110)}
                    height={numberProp(props, 'height', 65)}
                    label={stringProp(props, 'label', action.target)}
                    seed={index + 1}
                  />
                );
              case 'show_vector':
                return (
                  <Arrow
                    x1={numberProp(props, 'x1', 80)}
                    y1={numberProp(props, 'y1', 150)}
                    x2={numberProp(props, 'x2', 320)}
                    y2={numberProp(props, 'y2', 150)}
                    label={stringProp(props, 'label', action.target)}
                  />
                );
              case 'derive_equation': {
                const latex = stringProp(props, 'latex', action.target);
                const highlight = stringProp(props, 'highlight', '');
                return (
                  <foreignObject x="35" y="90" width="330" height="120">
                    <div className="equation-card" data-highlight={highlight}>
                      <KatexBlock latex={highlightedLatex(latex, highlight)} />
                    </div>
                  </foreignObject>
                );
              }
              case 'animate_motion': {
                const x = numberProp(props, 'x', 60);
                const toX = numberProp(props, 'toX', 320);
                return (
                  <g transform={`translate(${x + (toX - x) * progress} 0)`}>
                    <Shape
                      kind="rect"
                      x={0}
                      y={numberProp(props, 'y', 145)}
                      width={65}
                      height={42}
                      label={action.target}
                    />
                  </g>
                );
              }
              case 'plot_function': {
                const xMin = numberProp(props, 'xMin', -5);
                const xMax = numberProp(props, 'xMax', 5);
                const functionId =
                  model?.kind === 'function_plot'
                    ? String(model.params.functionId)
                    : stringProp(props, 'functionId', 'identity');
                const points = functionPoints(functionId, xMin, xMax);
                return (
                  <JsxGraphCanvas kind="function" points={points} reducedMotion={reducedMotion}>
                    <Axes />
                    <FunctionCurve points={screenPoints(points, xMin, xMax)} />
                  </JsxGraphCanvas>
                );
              }
              case 'highlight':
                return (
                  <>
                    <rect
                      x={numberProp(props, 'x', 100)}
                      y={numberProp(props, 'y', 80)}
                      width={numberProp(props, 'width', 180)}
                      height={numberProp(props, 'height', 90)}
                      rx="8"
                      fill="none"
                      stroke={stringProp(props, 'color', '#f59e0b')}
                      strokeWidth="5"
                    />
                    <Annotation x={numberProp(props, 'x', 100)} y={numberProp(props, 'y', 80) - 8}>
                      {stringProp(props, 'label', action.target)}
                    </Annotation>
                  </>
                );
              case 'annotate':
                return (
                  <Annotation x={numberProp(props, 'x', 80)} y={numberProp(props, 'y', 65)}>
                    {stringProp(props, 'text', action.target)}
                  </Annotation>
                );
              default:
                return (
                  <g data-testid="unknown-action-fallback">
                    <Annotation x={40} y={45 + index * 24}>
                      Unsupported action “{action.kind}” for {action.target}
                    </Annotation>
                  </g>
                );
            }
          })();
          return (
            <ActionGroup
              key={`${action.target}-${index}`}
              progress={progress}
              reducedMotion={reducedMotion}
            >
              {content}
            </ActionGroup>
          );
        })}
      </svg>
    </div>
  );
}
