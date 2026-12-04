import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import { ClippyCharacter, type ClippyState } from './ClippyCharacter';
import { useReducedMotion } from './use-reduced-motion';

export interface OverlayPosition {
  x: number;
  y: number;
}

interface OverlayShellProps {
  state: ClippyState;
  children: ReactNode;
  initialPosition?: OverlayPosition;
  onPositionChange?: (position: OverlayPosition) => void;
}

export function OverlayShell({
  state,
  children,
  initialPosition = { x: 24, y: 24 },
  onPositionChange,
}: OverlayShellProps) {
  const [open, setOpen] = useState(true);
  const [position, setPosition] = useState(initialPosition);
  const panelRef = useRef<HTMLElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const dragRef = useRef<{ pointerId: number; offsetX: number; offsetY: number } | null>(null);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if (event.altKey && event.key.toLowerCase() === 'c') {
        event.preventDefault();
        setOpen((value) => !value);
      }
    };
    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, []);

  useEffect(() => {
    if (open) {
      previousFocusRef.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
      panelRef.current
        ?.querySelector<HTMLElement>('button, input, textarea, [tabindex]:not([tabindex="-1"])')
        ?.focus();
    } else {
      previousFocusRef.current?.focus();
    }
  }, [open]);

  const startDrag = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return;
    dragRef.current = {
      pointerId: event.pointerId,
      offsetX: event.clientX - position.x,
      offsetY: event.clientY - position.y,
    };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const moveDrag = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (!dragRef.current || dragRef.current.pointerId !== event.pointerId) return;
    const maxX = Math.max(0, window.innerWidth - 72);
    const maxY = Math.max(0, window.innerHeight - 72);
    const next = {
      x: Math.min(maxX, Math.max(0, event.clientX - dragRef.current.offsetX)),
      y: Math.min(maxY, Math.max(0, event.clientY - dragRef.current.offsetY)),
    };
    setPosition(next);
    onPositionChange?.(next);
  };

  const endDrag = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (dragRef.current?.pointerId === event.pointerId) dragRef.current = null;
  };

  return (
    <aside
      ref={panelRef}
      className={`clippy-overlay${open ? ' is-open' : ' is-collapsed'}${reducedMotion ? ' reduce-motion' : ''}`}
      style={{ left: position.x, top: position.y }}
      aria-label="Paper Clippy assistant"
      data-paper-clippy-root
    >
      <div className="clippy-toolbar">
        <button
          type="button"
          className="clippy-drag-handle"
          aria-label="Drag Paper Clippy"
          onPointerDown={startDrag}
          onPointerMove={moveDrag}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
        >
          <ClippyCharacter state={state} reducedMotion={reducedMotion} />
        </button>
        <div>
          <strong>Paper Clippy</strong>
          <span className="clippy-state-label" aria-live="polite">
            {state}
          </span>
        </div>
        <button
          type="button"
          className="clippy-collapse"
          aria-expanded={open}
          aria-label={open ? 'Collapse Paper Clippy' : 'Open Paper Clippy'}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? '−' : '+'}
        </button>
      </div>
      {open && <div className="clippy-panel">{children}</div>}
    </aside>
  );
}
