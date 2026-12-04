import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ClippyCharacter } from './ClippyCharacter';
import { OverlayShell } from './OverlayShell';

function renderOverlay(onPositionChange = vi.fn()) {
  return {
    onPositionChange,
    ...render(
      <OverlayShell
        state="idle"
        initialPosition={{ x: 20, y: 30 }}
        onPositionChange={onPositionChange}
      >
        <button type="button">Ask Clippy</button>
      </OverlayShell>,
    ),
  };
}

describe('OverlayShell', () => {
  it('collapses and restores its panel', () => {
    renderOverlay();
    fireEvent.click(screen.getByRole('button', { name: 'Collapse Paper Clippy' }));
    expect(screen.queryByRole('button', { name: 'Ask Clippy' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Open Paper Clippy' }));
    expect(screen.queryByRole('button', { name: 'Ask Clippy' })).not.toBeNull();
  });

  it('toggles from Alt+C', () => {
    renderOverlay();
    fireEvent.keyDown(window, { altKey: true, key: 'c' });
    expect(screen.queryByText('Ask Clippy')).toBeNull();
  });

  it('reports bounded drag positions', () => {
    const { onPositionChange } = renderOverlay();
    const handle = screen.getByRole('button', { name: 'Drag Paper Clippy' });
    fireEvent.pointerDown(handle, { pointerId: 1, button: 0, clientX: 30, clientY: 40 });
    fireEvent.pointerMove(handle, { pointerId: 1, clientX: 130, clientY: 170 });
    fireEvent.pointerUp(handle, { pointerId: 1 });
    expect(onPositionChange).toHaveBeenCalledWith({ x: 120, y: 160 });
  });

  it.each(['idle', 'listening', 'thinking', 'talking'] as const)(
    'labels the %s character state',
    (state) => {
      render(<ClippyCharacter state={state} />);
      expect(screen.getByRole('img').getAttribute('data-state')).toBe(state);
    },
  );
});
