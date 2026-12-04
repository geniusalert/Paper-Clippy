import { newtonLesson } from '@paper-clippy/contract';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ModelControls } from './ModelControls';
describe('ModelControls', () => {
  it('updates the Newton readout, equation, and diagram when mass changes', () => {
    render(<ModelControls model={newtonLesson.model} />);
    const block = screen.getByTestId('model-block');
    const initialX = block.getAttribute('x');
    fireEvent.change(screen.getByLabelText('Mass'), { target: { value: '1' } });
    expect(screen.getByText(/a = 20 m\/s²/)).toBeInTheDocument();
    expect(screen.getAllByText('1 kg')).toHaveLength(2);
    expect(block.getAttribute('x')).not.toBe(initialX);
    expect(screen.getByLabelText('Live linear motion diagram')).toBeInTheDocument();
  });
});
