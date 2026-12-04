import { render } from '@testing-library/react';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { Arrow, Axes, FunctionCurve, NodeGraph, Particles, Shape, SvgDefs } from './Primitives';
import { jitterPoint, jitterPoints } from './jitter';

describe('visual primitives', () => {
  it('renders the SVG primitive families', () => {
    const { container } = render(
      <svg>
        <SvgDefs />
        <Shape kind="rect" label="block" />
        <Arrow x1={0} y1={0} x2={30} y2={20} label="F" />
        <Axes />
        <FunctionCurve
          points={[
            { x: 0, y: 1 },
            { x: 2, y: 3 },
          ]}
        />
        <NodeGraph
          nodes={[
            { id: 'a', x: 20, y: 20 },
            { id: 'b', x: 80, y: 20 },
          ]}
          edges={[{ from: 'a', to: 'b' }]}
        />
        <Particles points={[{ x: 10, y: 10 }]} />
      </svg>,
    );
    for (const name of ['shape', 'arrow', 'axes', 'curve', 'graph', 'particles'])
      expect(container.querySelector(`[data-primitive="${name}"]`)).toBeTruthy();
  });
  it('produces deterministic jitter for a fixed seed', () => {
    const points = [
      { x: 10, y: 20 },
      { x: 30, y: 40 },
    ];
    expect(jitterPoints(points, 2, 42)).toEqual(jitterPoints(points, 2, 42));
    expect(jitterPoints(points, 2, 42)).not.toEqual(jitterPoints(points, 2, 43));
  });
  it('never moves a point outside the requested amplitude', () => {
    fc.assert(
      fc.property(
        fc.double({ min: -1e4, max: 1e4, noNaN: true }),
        fc.double({ min: -1e4, max: 1e4, noNaN: true }),
        fc.double({ min: 0, max: 20, noNaN: true }),
        fc.integer(),
        (x, y, amplitude, seed) => {
          const result = jitterPoint({ x, y }, amplitude, seed);
          expect(Math.abs(result.x - x)).toBeLessThanOrEqual(amplitude + Number.EPSILON);
          expect(Math.abs(result.y - y)).toBeLessThanOrEqual(amplitude + Number.EPSILON);
        },
      ),
      { numRuns: 100 },
    );
  });
});
