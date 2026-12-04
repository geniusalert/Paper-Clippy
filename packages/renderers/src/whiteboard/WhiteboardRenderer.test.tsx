import { binarySearchLesson, newtonLesson } from '@paper-clippy/contract';
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { strokeProgress, WhiteboardRenderer } from './WhiteboardRenderer';
describe('WhiteboardRenderer', () => {
  const step = newtonLesson.steps[0]!;
  it('preserves stroke order while seeking', () => {
    const { container, rerender } = render(<WhiteboardRenderer step={step} elapsedMs={1000} />);
    let indexes = [...container.querySelectorAll('[data-stroke-index]')].map((node) =>
      Number(node.getAttribute('data-stroke-index')),
    );
    expect(indexes).toEqual([...indexes].sort((a, b) => a - b));
    rerender(<WhiteboardRenderer step={step} elapsedMs={2500} />);
    indexes = [...container.querySelectorAll('[data-stroke-index]')].map((node) =>
      Number(node.getAttribute('data-stroke-index')),
    );
    expect(indexes).toEqual([...indexes].sort((a, b) => a - b));
  });
  it('uses deterministic paths and widths for a fixed seed', () => {
    const first = render(<WhiteboardRenderer step={step} elapsedMs={2500} seed={44} />);
    const signature = [...first.container.querySelectorAll('path[data-stroke-index]')].map(
      (path) => `${path.getAttribute('d')}|${path.getAttribute('stroke-width')}`,
    );
    first.unmount();
    const second = render(<WhiteboardRenderer step={step} elapsedMs={2500} seed={44} />);
    expect(
      [...second.container.querySelectorAll('path[data-stroke-index]')].map(
        (path) => `${path.getAttribute('d')}|${path.getAttribute('stroke-width')}`,
      ),
    ).toEqual(signature);
  });
  it('matches each stroke timing budget', () => {
    for (const stroke of step.board.strokes) {
      expect(strokeProgress(stroke, stroke.delayMs)).toBe(0);
      expect(strokeProgress(stroke, stroke.delayMs + stroke.drawMs)).toBe(1);
    }
  });
  it('renders final frames without a pen for reduced motion', () => {
    const { queryByTestId, container } = render(
      <WhiteboardRenderer step={step} elapsedMs={0} reducedMotion />,
    );
    expect(queryByTestId('whiteboard-pen')).not.toBeInTheDocument();
    expect(container.querySelectorAll('[data-stroke-index]')).toHaveLength(
      step.board.strokes.length,
    );
  });
});

describe('whiteboard erase and pen geometry', () => {
  it('wipes prior strokes only after the erase stroke completes', () => {
    const step = binarySearchLesson.steps[1]!;
    const drawing = render(<WhiteboardRenderer step={step} elapsedMs={1050} />);
    expect(drawing.container.querySelector('[data-stroke-index="0"]')).toBeTruthy();
    expect(drawing.container.querySelector('[data-erase="true"]')).toHaveAttribute(
      'data-progress',
      '0.500',
    );
    drawing.rerender(<WhiteboardRenderer step={step} elapsedMs={1400} />);
    expect(drawing.container.querySelector('[data-stroke-index="0"]')).toBeNull();
  });
  it('places the pen on the current declared stroke', () => {
    const { getByTestId } = render(
      <WhiteboardRenderer step={newtonLesson.steps[0]!} elapsedMs={350} seed={44} />,
    );
    expect(getByTestId('whiteboard-pen')).toHaveAttribute('data-stroke-index-active', '0');
    expect(getByTestId('whiteboard-pen').getAttribute('transform')).toMatch(/^translate\(/);
  });
});
