import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import type { GraphEdge, GraphNode } from '../primitives';

interface BoardLike {
  create(kind: string, parents: unknown[], attributes?: Record<string, unknown>): unknown;
}

interface JsxGraphLike {
  JSXGraph: {
    initBoard(id: string, options: Record<string, unknown>): BoardLike;
    freeBoard(board: BoardLike): void;
  };
}

function supportsInteractiveBoard(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof ResizeObserver !== 'undefined' &&
    typeof SVGElement !== 'undefined' &&
    typeof (SVGElement.prototype as SVGElement & { getBBox?: unknown }).getBBox === 'function'
  );
}

interface JsxGraphCanvasProps {
  kind: 'function' | 'network';
  points?: ReadonlyArray<{ x: number; y: number }>;
  nodes?: readonly GraphNode[];
  edges?: readonly GraphEdge[];
  reducedMotion?: boolean;
  children: ReactNode;
}

/** Uses JSXGraph in browsers and native SVG in reduced-motion, SSR, and jsdom. */
export function JsxGraphCanvas({
  kind,
  points = [],
  nodes = [],
  edges = [],
  reducedMotion = false,
  children,
}: JsxGraphCanvasProps) {
  const rawId = useId();
  const id = `paper-clippy-jxg-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const enabled = !reducedMotion && supportsInteractiveBoard();
  const dataSignature = JSON.stringify({ points, nodes, edges });
  const [ready, setReady] = useState(false);
  const boardRef = useRef<BoardLike | null>(null);

  useEffect(() => {
    if (!enabled) {
      setReady(false);
      return;
    }
    let disposed = false;
    let api: JsxGraphLike | null = null;
    void import('jsxgraph')
      .then((module) => {
        if (disposed) return;
        api = module.default as JsxGraphLike;
        const yValues = points.map((point) => point.y).filter(Number.isFinite);
        const xValues = points.map((point) => point.x).filter(Number.isFinite);
        const minX = xValues.length ? Math.min(...xValues) : 0;
        const maxX = xValues.length ? Math.max(...xValues) : 400;
        const minY = yValues.length ? Math.min(...yValues) : 0;
        const maxY = yValues.length ? Math.max(...yValues) : 300;
        const xPad = Math.max(1, (maxX - minX) * 0.08);
        const yPad = Math.max(1, (maxY - minY) * 0.12);
        const boundingbox =
          kind === 'function'
            ? [minX - xPad, maxY + yPad, maxX + xPad, minY - yPad]
            : [0, 300, 400, 0];
        const board = api.JSXGraph.initBoard(id, {
          axis: kind === 'function',
          boundingbox,
          keepAspectRatio: false,
          showCopyright: false,
          showNavigation: false,
          pan: { enabled: false },
          zoom: { enabled: false },
        });
        boardRef.current = board;
        if (kind === 'function') {
          board.create('curve', [points.map((point) => point.x), points.map((point) => point.y)], {
            strokeColor: '#2563eb',
            strokeWidth: 3,
            fixed: true,
            highlight: false,
          });
        } else {
          const byId = new Map<string, unknown>();
          for (const node of nodes) {
            byId.set(
              node.id,
              board.create('point', [node.x, 300 - node.y], {
                name: node.label ?? node.id,
                fixed: true,
                size: 6,
                strokeColor: '#17324d',
                fillColor: '#e6f1fb',
                highlight: false,
              }),
            );
          }
          for (const edge of edges) {
            const from = byId.get(edge.from);
            const to = byId.get(edge.to);
            if (from && to)
              board.create('segment', [from, to], {
                strokeColor: '#8aa0b5',
                strokeWidth: 2,
                fixed: true,
                highlight: false,
              });
          }
        }
        setReady(true);
      })
      .catch(() => setReady(false));
    return () => {
      disposed = true;
      const board = boardRef.current;
      boardRef.current = null;
      if (board && api) api.JSXGraph.freeBoard(board);
    };
  }, [dataSignature, enabled, id, kind]);

  return (
    <>
      <g data-renderer-fallback={kind} visibility={ready ? 'hidden' : 'visible'}>
        {children}
      </g>
      {enabled && (
        <foreignObject x="0" y="0" width="400" height="300" opacity={ready ? 1 : 0}>
          <div
            id={id}
            data-testid={`jsxgraph-${kind}`}
            style={{ width: '400px', height: '300px', background: '#fff' }}
          />
        </foreignObject>
      )}
    </>
  );
}
