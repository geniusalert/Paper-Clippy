import type { CapturedSelection } from './selection';

export function SelectionAffordance({
  capture,
  onExplain,
}: {
  capture: CapturedSelection;
  onExplain: (capture: CapturedSelection) => void;
}) {
  const left = Math.max(8, Math.min(window.innerWidth - 138, capture.rect.left));
  const top = Math.max(8, capture.rect.bottom + 8);
  return (
    <button
      type="button"
      className="selection-affordance"
      style={{ left, top }}
      onClick={() => onExplain(capture)}
      aria-label={`Explain selected text: ${capture.context.selectedText.slice(0, 80)}`}
    >
      Explain this
    </button>
  );
}
