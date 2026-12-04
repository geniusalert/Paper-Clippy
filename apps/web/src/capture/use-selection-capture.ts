import { useEffect, useState } from 'react';
import { captureSelection, type CapturedSelection } from './selection';

export function useSelectionCapture(delayMs = 160) {
  const [capture, setCapture] = useState<CapturedSelection | null>(null);

  useEffect(() => {
    let timer: number | undefined;
    const update = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setCapture(captureSelection()), delayMs);
    };
    document.addEventListener('selectionchange', update);
    document.addEventListener('pointerup', update);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('selectionchange', update);
      document.removeEventListener('pointerup', update);
    };
  }, [delayMs]);

  return { capture, clearCapture: () => setCapture(null) };
}
