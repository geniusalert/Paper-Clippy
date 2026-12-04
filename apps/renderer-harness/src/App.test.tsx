// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { lessonFixtures } from '@paper-clippy/contract';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from './App';
afterEach(cleanup);
describe('renderer harness', () => {
  it('selects and renders every frozen fixture without a backend', async () => {
    render(<App />);
    const selector = screen.getByLabelText('Lesson');
    for (const fixture of lessonFixtures) {
      fireEvent.change(selector, { target: { value: fixture.id } });
      expect(screen.getByRole('heading', { name: fixture.steps[0]!.title })).toBeInTheDocument();
      expect(screen.getByTestId('explore-renderer')).toBeInTheDocument();
    }
    fireEvent.click(screen.getByRole('button', { name: 'Whiteboard' }));
    await waitFor(() => expect(screen.getByTestId('whiteboard-renderer')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: 'Gallery' }));
    expect(screen.getByRole('region', { name: 'Primitive gallery' })).toBeInTheDocument();
  });
});
