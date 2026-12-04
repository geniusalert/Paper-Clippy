import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { overlayCss } from './styles';

export function ShadowOverlayHost({ children }: { children: ReactNode }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [mountNode, setMountNode] = useState<HTMLDivElement | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const root = host.shadowRoot ?? host.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = overlayCss;
    const mount = document.createElement('div');
    root.replaceChildren(style, mount);
    setMountNode(mount);
    return () => {
      root.replaceChildren();
      setMountNode(null);
    };
  }, []);

  return (
    <div ref={hostRef} data-paper-clippy-host>
      {mountNode ? createPortal(children, mountNode) : null}
    </div>
  );
}
