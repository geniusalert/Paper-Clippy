import type { BoardStroke, LessonSpec } from './schema.js';

const ink = (
  kind: BoardStroke['kind'],
  geom: BoardStroke['geom'],
  delayMs: number,
  drawMs = 700,
): BoardStroke => ({
  kind,
  geom,
  style: { color: '#16324f', width: 3, sketch: 0.18 },
  delayMs,
  drawMs,
});

export const newtonLesson: LessonSpec = {
  id: 'newton-second-law',
  concept: "Newton's second law",
  domain: 'physics',
  summary: 'Net force causes acceleration in proportion to force and inversely to mass.',
  equations: [
    { latex: 'F_{net}=ma', label: 'Newton’s second law' },
    { latex: 'a=F_{net}/m', label: 'Acceleration' },
  ],
  assumptions: ['One-dimensional motion', 'Constant net force', 'Positive mass'],
  model: {
    kind: 'linear_motion',
    params: { position: 0, velocity: 0, duration: 3 },
    controls: [
      { id: 'mass', label: 'Mass', min: 1, max: 20, step: 1, default: 5, unit: 'kg' },
      { id: 'force', label: 'Force', min: -40, max: 40, step: 1, default: 20, unit: 'N' },
    ],
  },
  steps: [
    {
      id: 'newton-object',
      title: 'Identify the object',
      narration: 'Start with a five kilogram block and the forces acting on it.',
      explore: {
        actions: [
          {
            kind: 'introduce_object',
            target: 'block',
            props: { x: 150, y: 120, width: 100, height: 60, label: '5 kg' },
            durationMs: 900,
          },
          {
            kind: 'show_vector',
            target: 'force',
            props: { x1: 250, y1: 150, x2: 350, y2: 150, label: '20 N' },
            durationMs: 900,
          },
        ],
      },
      board: {
        viewBox: [0, 0, 400, 300],
        strokes: [
          ink('rect', { x: 120, y: 100, width: 100, height: 60 }, 0),
          ink('text', { x: 145, y: 137, text: 'm = 5 kg' }, 550),
          ink('arrow', { x1: 225, y1: 130, x2: 340, y2: 130 }, 900),
          ink('text', { x: 270, y: 110, text: 'F = 20 N' }, 1400),
        ],
      },
    },
    {
      id: 'newton-derive',
      title: 'Solve for acceleration',
      narration: 'Divide both sides by mass to isolate acceleration.',
      explore: {
        actions: [
          {
            kind: 'derive_equation',
            target: 'equation',
            props: { latex: 'F=ma', highlight: 'm' },
            durationMs: 1000,
          },
          {
            kind: 'derive_equation',
            target: 'equation',
            props: { latex: 'a=\\frac{F}{m}', highlight: 'a' },
            durationMs: 1000,
          },
        ],
      },
      board: {
        viewBox: [0, 0, 400, 300],
        strokes: [
          ink('latex', { x: 120, y: 70, latex: 'F=ma' }, 0, 600),
          ink('latex', { x: 105, y: 135, latex: 'a=\\frac{F}{m}' }, 700, 700),
          ink('latex', { x: 75, y: 210, latex: 'a=\\frac{20}{5}=4\\,m/s^2' }, 1500, 900),
        ],
      },
    },
    {
      id: 'newton-motion',
      title: 'Observe the motion',
      narration: 'The block accelerates at four metres per second squared.',
      explore: {
        actions: [
          {
            kind: 'animate_motion',
            target: 'block',
            props: { x: 60, y: 145, toX: 330, acceleration: 4 },
            durationMs: 2200,
          },
          {
            kind: 'annotate',
            target: 'readout',
            props: { x: 140, y: 55, text: 'a = 4 m/s²' },
            durationMs: 700,
          },
        ],
      },
      board: {
        viewBox: [0, 0, 400, 300],
        strokes: [
          ink('axes', { x: 40, y: 220, width: 320, height: 150 }, 0),
          ink(
            'curve',
            {
              points: [
                [40, 210],
                [100, 200],
                [170, 170],
                [250, 115],
                [350, 35],
              ],
            },
            600,
            1700,
          ),
          ink('text', { x: 230, y: 80, text: 'x ∝ t²' }, 1900),
        ],
      },
    },
  ],
  checks: [
    {
      question: 'What happens to acceleration when mass doubles?',
      answer: 'It halves if force stays constant.',
    },
  ],
};

export const derivativeLesson: LessonSpec = {
  id: 'derivative-slope',
  concept: 'Derivative as slope',
  domain: 'math',
  summary: 'A derivative is the limiting slope of secant lines near a point.',
  equations: [
    { latex: "f'(x)=\\lim_{h\\to0}\\frac{f(x+h)-f(x)}{h}", label: 'Derivative definition' },
  ],
  assumptions: ['The function is differentiable near the chosen point'],
  model: {
    kind: 'function_plot',
    params: { functionId: 'quadratic', xMin: -4, xMax: 4 },
    controls: [{ id: 'x', label: 'Point x', min: -3, max: 3, step: 0.25, default: 1, unit: '' }],
  },
  steps: [
    {
      id: 'derivative-curve',
      title: 'Plot the function',
      narration: 'The curve y equals x squared bends upward.',
      explore: {
        actions: [
          {
            kind: 'plot_function',
            target: 'curve',
            props: { functionId: 'quadratic', xMin: -4, xMax: 4 },
            durationMs: 1500,
          },
        ],
      },
      board: {
        viewBox: [0, 0, 400, 300],
        strokes: [
          ink('axes', { x: 40, y: 250, width: 320, height: 220 }, 0),
          ink(
            'curve',
            {
              points: [
                [80, 40],
                [140, 160],
                [200, 240],
                [260, 160],
                [320, 40],
              ],
            },
            500,
            1400,
          ),
        ],
      },
    },
    {
      id: 'derivative-tangent',
      title: 'Approach the tangent',
      narration: 'As the second point approaches, the secant slope approaches the derivative.',
      explore: {
        actions: [
          {
            kind: 'show_vector',
            target: 'tangent',
            props: { x1: 90, y1: 235, x2: 310, y2: 55, label: 'slope = 2x' },
            durationMs: 1200,
          },
          {
            kind: 'derive_equation',
            target: 'definition',
            props: { latex: "f'(x)=2x", highlight: '2x' },
            durationMs: 1000,
          },
        ],
      },
      board: {
        viewBox: [0, 0, 400, 300],
        strokes: [
          ink('line', { x1: 85, y1: 235, x2: 315, y2: 55 }, 0, 1100),
          ink('latex', { x: 135, y: 250, latex: "f'(x)=2x" }, 1000, 800),
        ],
      },
    },
  ],
};

export const binarySearchLesson: LessonSpec = {
  id: 'binary-search',
  concept: 'Binary search',
  domain: 'cs',
  summary: 'Binary search repeatedly discards half of a sorted search range.',
  equations: [{ latex: 'T(n)=O(\\log_2 n)', label: 'Time complexity' }],
  assumptions: ['Input array is sorted in ascending order'],
  model: {
    kind: 'algorithm_trace',
    params: { values: '2,5,8,12,16,23,38,56', target: 23 },
    controls: [{ id: 'target', label: 'Target', min: 2, max: 56, step: 1, default: 23, unit: '' }],
  },
  steps: [
    {
      id: 'binary-range',
      title: 'Start with the full range',
      narration: 'The target may be anywhere in the sorted array.',
      explore: {
        actions: [
          {
            kind: 'introduce_object',
            target: 'array',
            props: { values: [2, 5, 8, 12, 16, 23, 38, 56] },
            durationMs: 1100,
          },
        ],
      },
      board: {
        viewBox: [0, 0, 400, 300],
        strokes: [ink('text', { x: 30, y: 130, text: '[2  5  8  12  16  23  38  56]' }, 0, 1200)],
      },
    },
    {
      id: 'binary-half',
      title: 'Compare the midpoint',
      narration: 'Twenty three is larger than twelve, so discard the left half.',
      explore: {
        actions: [
          {
            kind: 'highlight',
            target: 'midpoint',
            props: { x: 150, y: 100, width: 45, height: 45, label: '12' },
            durationMs: 900,
          },
        ],
      },
      board: {
        viewBox: [0, 0, 400, 300],
        strokes: [
          ink('rect', { x: 145, y: 90, width: 48, height: 45 }, 0, 600),
          { ...ink('rect', { x: 25, y: 75, width: 170, height: 80 }, 700, 700), erase: true },
        ],
      },
    },
    {
      id: 'binary-found',
      title: 'Find the target',
      narration: 'The next midpoint is twenty three, so the search terminates.',
      explore: {
        actions: [
          {
            kind: 'highlight',
            target: 'found',
            props: { x: 245, y: 100, width: 45, height: 45, label: '23', color: '#198754' },
            durationMs: 900,
          },
          {
            kind: 'annotate',
            target: 'bound',
            props: { x: 110, y: 200, text: 'At most ⌈log₂ n⌉ + 1 checks' },
            durationMs: 900,
          },
        ],
      },
      board: {
        viewBox: [0, 0, 400, 300],
        strokes: [
          ink('circle', { cx: 265, cy: 115, r: 34 }, 0),
          ink('text', { x: 235, y: 190, text: 'Found!' }, 650),
        ],
      },
    },
  ],
};

export const neuralNetworkLesson: LessonSpec = {
  id: 'neural-forward-pass',
  concept: 'Neural-network forward pass',
  domain: 'cs',
  summary:
    'A forward pass combines weighted inputs and applies activation functions layer by layer.',
  equations: [{ latex: 'a^{(l)}=\\sigma(W^{(l)}a^{(l-1)}+b^{(l)})', label: 'Layer activation' }],
  assumptions: ['Weights and biases are fixed during the pass'],
  model: {
    kind: 'graph_network',
    params: { nodes: 'x1,x2,h1,h2,y', edges: 'x1:h1,x1:h2,x2:h1,x2:h2,h1:y,h2:y', start: 'x1' },
    controls: [],
  },
  steps: [
    {
      id: 'network-structure',
      title: 'Connect the layers',
      narration: 'Inputs connect to hidden units, which connect to the output.',
      explore: {
        actions: [
          { kind: 'introduce_object', target: 'network', props: { graph: true }, durationMs: 1000 },
          {
            kind: 'highlight',
            target: 'hidden-layer',
            props: { x: 170, y: 45, width: 70, height: 210 },
            durationMs: 700,
          },
        ],
      },
      board: {
        viewBox: [0, 0, 400, 300],
        strokes: [
          ink('circle', { cx: 70, cy: 90, r: 18 }, 0),
          ink('circle', { cx: 70, cy: 200, r: 18 }, 300),
          ink('circle', { cx: 200, cy: 90, r: 18 }, 600),
          ink('circle', { cx: 200, cy: 200, r: 18 }, 900),
          ink('circle', { cx: 330, cy: 145, r: 18 }, 1200),
        ],
      },
    },
    {
      id: 'network-activation',
      title: 'Propagate activations',
      narration: 'Each unit computes a weighted sum, then passes it through an activation.',
      explore: {
        actions: [
          {
            kind: 'show_vector',
            target: 'activation-flow',
            props: { x1: 80, y1: 145, x2: 320, y2: 145, label: 'activations' },
            durationMs: 1200,
          },
          {
            kind: 'derive_equation',
            target: 'activation',
            props: { latex: 'a=\\sigma(Wx+b)', highlight: '\\sigma' },
            durationMs: 1000,
          },
        ],
      },
      board: {
        viewBox: [0, 0, 400, 300],
        strokes: [
          ink('arrow', { x1: 90, y1: 145, x2: 310, y2: 145 }, 0, 1000),
          ink('latex', { x: 110, y: 220, latex: 'a=\\sigma(Wx+b)' }, 950, 900),
        ],
      },
    },
  ],
};

export const lessonFixtures = [
  newtonLesson,
  derivativeLesson,
  binarySearchLesson,
  neuralNetworkLesson,
] as const;
export const lessonFixturesById: Record<string, LessonSpec> = Object.fromEntries(
  lessonFixtures.map((lesson) => [lesson.id, lesson]),
);
