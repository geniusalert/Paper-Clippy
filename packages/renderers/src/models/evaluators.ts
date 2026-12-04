import type { Control, FunctionPlotId, LessonSpec } from '@paper-clippy/contract';

export type ControlValues = Record<string, number>;
export interface LinearMotionResult {
  kind: 'linear_motion';
  mass: number;
  force: number;
  duration: number;
  acceleration: number;
  finalVelocity: number;
  finalPosition: number;
}
export interface ProjectileResult {
  kind: 'projectile';
  speed: number;
  angleDegrees: number;
  gravity: number;
  range: number;
  flightTime: number;
  maxHeight: number;
  trajectory: Array<{ x: number; y: number }>;
}
export interface FunctionPlotResult {
  kind: 'function_plot';
  points: Array<{ x: number; y: number }>;
  selectedX: number;
  selectedY: number;
  slope: number;
}
export interface AlgorithmTraceResult {
  kind: 'algorithm_trace';
  found: boolean;
  index: number;
  checks: number[];
  theoreticalMax: number;
  values: number[];
  target: number;
}
export interface GraphNetworkResult {
  kind: 'graph_network';
  traversal: string[];
  edges: Array<{ from: string; to: string }>;
  nodes: string[];
}
export interface StaticDiagramResult {
  kind: 'static_diagram';
}
export type ModelResult =
  | LinearMotionResult
  | ProjectileResult
  | FunctionPlotResult
  | AlgorithmTraceResult
  | GraphNetworkResult
  | StaticDiagramResult;

const finite = (value: number, fallback = 0): number => (Number.isFinite(value) ? value : fallback);
const numberParam = (
  params: Record<string, string | number>,
  key: string,
  fallback: number,
): number => finite(Number(params[key] ?? fallback), fallback);

export function resolveControlValues(
  controls: readonly Control[],
  values: ControlValues = {},
): ControlValues {
  return Object.fromEntries(
    controls.map((control) => {
      const requested = finite(values[control.id] ?? control.default, control.default);
      return [control.id, Math.min(control.max, Math.max(control.min, requested))];
    }),
  );
}

const functionPlots: Record<FunctionPlotId, (x: number) => number> = {
  identity: (x) => x,
  quadratic: (x) => x ** 2,
  cubic: (x) => x ** 3,
  sine: Math.sin,
  cosine: Math.cos,
  exponential: Math.exp,
  absolute: Math.abs,
};

export function resolveFunctionPlot(functionId: string): (x: number) => number {
  if (!Object.hasOwn(functionPlots, functionId)) {
    throw new Error(`Unsupported function plot: ${functionId}`);
  }
  const plot = functionPlots[functionId as FunctionPlotId];
  return (x: number) => finite(plot(finite(x)));
}

function parseNumberList(value: string | number | undefined): number[] {
  return String(value ?? '')
    .split(',')
    .map(Number)
    .filter(Number.isFinite);
}
function parseStringList(value: string | number | undefined): string[] {
  return String(value ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

export function evaluateModel(
  model: LessonSpec['model'],
  requestedValues: ControlValues = {},
): ModelResult {
  const values = resolveControlValues(model.controls, requestedValues);
  const params = model.params;
  switch (model.kind) {
    case 'linear_motion': {
      const mass = Math.max(Number.EPSILON, values.mass ?? numberParam(params, 'mass', 1));
      const force = values.force ?? numberParam(params, 'force', 0);
      const duration = Math.max(0, values.duration ?? numberParam(params, 'duration', 1));
      const velocity = values.velocity ?? numberParam(params, 'velocity', 0);
      const position = values.position ?? numberParam(params, 'position', 0);
      const acceleration = finite(force / mass);
      return {
        kind: model.kind,
        mass,
        force,
        duration,
        acceleration,
        finalVelocity: finite(velocity + acceleration * duration),
        finalPosition: finite(position + velocity * duration + 0.5 * acceleration * duration ** 2),
      };
    }
    case 'projectile': {
      const speed = Math.max(0, values.speed ?? numberParam(params, 'speed', 10));
      const angleDegrees = values.angle ?? numberParam(params, 'angle', 45);
      const angle = (angleDegrees * Math.PI) / 180;
      const gravity = Math.max(
        Number.EPSILON,
        values.gravity ?? numberParam(params, 'gravity', 9.81),
      );
      const range = finite((speed ** 2 * Math.sin(2 * angle)) / gravity);
      const flightTime = finite((2 * speed * Math.sin(angle)) / gravity);
      const maxHeight = finite((speed ** 2 * Math.sin(angle) ** 2) / (2 * gravity));
      const trajectory = Array.from({ length: 41 }, (_, index) => {
        const time = (flightTime * index) / 40;
        return {
          x: finite(speed * Math.cos(angle) * time),
          y: finite(speed * Math.sin(angle) * time - 0.5 * gravity * time ** 2),
        };
      });
      return {
        kind: model.kind,
        speed,
        angleDegrees,
        gravity,
        range,
        flightTime,
        maxHeight,
        trajectory,
      };
    }
    case 'function_plot': {
      const evaluate = resolveFunctionPlot(String(params.functionId ?? 'identity'));
      const xMin = values.xMin ?? numberParam(params, 'xMin', -5);
      const xMax = values.xMax ?? numberParam(params, 'xMax', 5);
      const selectedX = Math.min(xMax, Math.max(xMin, values.x ?? numberParam(params, 'x', 0)));
      const selectedY = finite(evaluate(selectedX));
      const delta = Math.max(1e-5, Math.abs(xMax - xMin) / 100_000);
      const slope = finite(
        (evaluate(selectedX + delta) - evaluate(selectedX - delta)) / (2 * delta),
      );
      const count = 81;
      const points = Array.from({ length: count }, (_, index) => {
        const x = xMin + ((xMax - xMin) * index) / (count - 1);
        return { x: finite(x), y: finite(evaluate(x)) };
      });
      return { kind: model.kind, points, selectedX, selectedY, slope };
    }
    case 'algorithm_trace': {
      const array = parseNumberList(params.values);
      const target = values.target ?? numberParam(params, 'target', 0);
      let low = 0;
      let high = array.length - 1;
      const checks: number[] = [];
      let index = -1;
      while (low <= high) {
        const middle = Math.floor((low + high) / 2);
        checks.push(middle);
        const candidate = array[middle]!;
        if (candidate === target) {
          index = middle;
          break;
        }
        if (candidate < target) low = middle + 1;
        else high = middle - 1;
      }
      return {
        kind: model.kind,
        found: index >= 0,
        index,
        checks,
        theoreticalMax: array.length ? Math.ceil(Math.log2(array.length)) + 1 : 0,
        values: array,
        target,
      };
    }
    case 'graph_network': {
      const nodes = parseStringList(params.nodes);
      const edges = parseStringList(params.edges)
        .map((edge) => edge.split(':'))
        .filter((edge): edge is [string, string] => edge.length === 2)
        .map(([from, to]) => ({ from, to }));
      const start = String(params.start ?? nodes[0] ?? '');
      const queue = start ? [start] : [];
      const visited = new Set<string>();
      while (queue.length) {
        const node = queue.shift()!;
        if (visited.has(node)) continue;
        visited.add(node);
        for (const edge of edges)
          if (edge.from === node && !visited.has(edge.to)) queue.push(edge.to);
      }
      return { kind: model.kind, traversal: [...visited], edges, nodes };
    }
    case 'static_diagram':
      return { kind: model.kind };
  }
}
