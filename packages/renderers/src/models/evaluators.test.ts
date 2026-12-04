import { lessonFixtures, newtonLesson } from '@paper-clippy/contract';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { evaluateModel, resolveControlValues, resolveFunctionPlot } from './evaluators';

function containsOnlyFiniteNumbers(value: unknown): boolean {
  if (typeof value === 'number') return Number.isFinite(value);
  if (Array.isArray(value)) return value.every(containsOnlyFiniteNumbers);
  if (value && typeof value === 'object')
    return Object.values(value).every(containsOnlyFiniteNumbers);
  return true;
}
describe('safe model evaluators', () => {
  it('computes Newton acceleration and clamps controls', () => {
    const result = evaluateModel(newtonLesson.model, { mass: 1, force: 20 });
    expect(result.kind).toBe('linear_motion');
    if (result.kind === 'linear_motion') expect(result.acceleration).toBe(20);
    expect(resolveControlValues(newtonLesson.model.controls, { mass: -50, force: 500 })).toEqual({
      mass: 1,
      force: 40,
    });
  });
  it('uses only predefined function plots', () => {
    expect(resolveFunctionPlot('quadratic')(3)).toBe(9);
    expect(resolveFunctionPlot('sine')(Math.PI / 2)).toBeCloseTo(1);
    expect(() => resolveFunctionPlot('x^2')).toThrow();
    expect(() => resolveFunctionPlot('constructor')).toThrow();
  });
  it('keeps projectile range symmetric around 45 degrees', () => {
    const model = {
      kind: 'projectile' as const,
      params: { speed: 20, gravity: 9.81 },
      controls: [{ id: 'angle', label: 'Angle', min: 0, max: 90, step: 1, default: 45, unit: '°' }],
    };
    fc.assert(
      fc.property(fc.double({ min: 0, max: 44, noNaN: true }), (delta) => {
        const lower = evaluateModel(model, { angle: 45 - delta });
        const upper = evaluateModel(model, { angle: 45 + delta });
        if (lower.kind === 'projectile' && upper.kind === 'projectile')
          expect(lower.range).toBeCloseTo(upper.range, 8);
      }),
      { numRuns: 60 },
    );
  });
  it('binary search terminates within its theoretical bound', () => {
    fc.assert(
      fc.property(
        fc.uniqueArray(fc.integer({ min: -1000, max: 1000 }), { minLength: 1, maxLength: 100 }),
        fc.integer({ min: -1100, max: 1100 }),
        (input, target) => {
          const values = [...input].sort((a, b) => a - b);
          const model = {
            kind: 'algorithm_trace' as const,
            params: { values: values.join(','), target },
            controls: [
              {
                id: 'target',
                label: 'Target',
                min: -1100,
                max: 1100,
                step: 1,
                default: target,
                unit: '',
              },
            ],
          };
          const result = evaluateModel(model, { target });
          expect(result.kind).toBe('algorithm_trace');
          if (result.kind === 'algorithm_trace') {
            expect(result.checks.length).toBeLessThanOrEqual(result.theoreticalMax);
            expect(result.found).toBe(values.includes(target));
          }
        },
      ),
      { numRuns: 100 },
    );
  });
  it('returns finite outputs for in-range generated linear inputs', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 1, max: 20, noNaN: true }),
        fc.double({ min: -40, max: 40, noNaN: true }),
        (mass, force) => {
          const result = evaluateModel(newtonLesson.model, { mass, force });
          if (result.kind === 'linear_motion')
            expect(
              Object.values(result)
                .filter((value): value is number => typeof value === 'number')
                .every(Number.isFinite),
            ).toBe(true);
        },
      ),
      { numRuns: 100 },
    );
  });
  it('returns only finite numeric outputs for every fixture across in-range controls', () => {
    for (const fixture of lessonFixtures) {
      const controls = fixture.model.controls;
      fc.assert(
        fc.property(
          fc.array(fc.double({ min: 0, max: 1, noNaN: true }), {
            minLength: controls.length,
            maxLength: controls.length,
          }),
          (ratios) => {
            const values = Object.fromEntries(
              controls.map((control, index) => [
                control.id,
                control.min + (control.max - control.min) * (ratios[index] ?? 0),
              ]),
            );
            expect(containsOnlyFiniteNumbers(evaluateModel(fixture.model, values))).toBe(true);
          },
        ),
        { numRuns: 50 },
      );
    }
  });
});
