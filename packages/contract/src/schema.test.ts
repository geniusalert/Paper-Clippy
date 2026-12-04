import { describe, expect, it } from 'vitest';
import { lessonFixtures } from './fixtures';
import { parseLessonSpec } from './schema';

describe('lesson contract', () => {
  it('validates every hand-written fixture', () => {
    for (const fixture of lessonFixtures) {
      expect(parseLessonSpec(fixture)).toEqual({ success: true, data: fixture });
    }
  });

  it('reports readable paths for malformed lessons', () => {
    const malformed = {
      ...lessonFixtures[0],
      steps: [{ ...lessonFixtures[0].steps[0], board: { viewBox: [0, 0, -1, 300], strokes: [] } }],
    };
    const result = parseLessonSpec(malformed);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.issues.some((issue) => issue.path === 'steps.0.board.viewBox.2')).toBe(true);
      expect(result.issues[0]?.message).toBeTruthy();
    }
  });

  it('rejects unsupported function plot identifiers', () => {
    const derivative = lessonFixtures.find((fixture) => fixture.model.kind === 'function_plot')!;
    const malformed = {
      ...derivative,
      model: { ...derivative.model, params: { ...derivative.model.params, functionId: 'x^2' } },
    };
    const result = parseLessonSpec(malformed);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.issues).toContainEqual({
        path: 'model.params.functionId',
        message: 'must name a supported predefined function plot',
      });
    }
  });
});
