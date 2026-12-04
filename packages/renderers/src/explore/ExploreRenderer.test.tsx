import { derivativeLesson, neuralNetworkLesson, newtonLesson } from '@paper-clippy/contract';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ExploreRenderer } from './ExploreRenderer';
describe('ExploreRenderer', () => {
  it('renders unknown runtime actions as annotations instead of throwing', () => {
    const step = {
      ...newtonLesson.steps[0],
      explore: {
        actions: [{ kind: 'future_action', target: 'future', props: {}, durationMs: 100 }],
      },
    } as unknown as (typeof newtonLesson.steps)[0];
    render(<ExploreRenderer step={step} elapsedMs={50} />);
    expect(screen.getByTestId('unknown-action-fallback')).toHaveTextContent('future_action');
  });
  it('maps equation actions through KaTeX with deterministic Motion transitions', () => {
    const { container } = render(
      <ExploreRenderer step={newtonLesson.steps[1]!} elapsedMs={10_000} />,
    );
    expect(container.querySelector('[data-primitive="katex"]')).toBeTruthy();
    expect(container.querySelector('[data-highlight="a"]')).toBeTruthy();
    expect(container.querySelector('[data-motion-transition="deterministic"]')).toBeTruthy();
  });
  it('uses native plot and network fallbacks when JSXGraph layout is unavailable', () => {
    const plot = render(<ExploreRenderer step={derivativeLesson.steps[0]!} elapsedMs={10_000} />);
    expect(
      plot.container.querySelector('[data-renderer-fallback="function"] [data-primitive="curve"]'),
    ).toBeTruthy();
    expect(plot.queryByTestId('jsxgraph-function')).not.toBeInTheDocument();
    plot.unmount();
    const network = render(
      <ExploreRenderer step={neuralNetworkLesson.steps[0]!} elapsedMs={10_000} />,
    );
    expect(
      network.container.querySelector(
        '[data-renderer-fallback="network"] [data-primitive="graph"]',
      ),
    ).toBeTruthy();
  });
});
