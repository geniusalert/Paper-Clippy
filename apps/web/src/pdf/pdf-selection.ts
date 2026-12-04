import type { CaptureContext } from '@paper-clippy/contract';
import { normalizeSelectedText } from '../capture/selection';

interface PdfSelectionOptions {
  selection: Selection | null;
  url: string;
  documentTitle: string;
}

function selectionElement(selection: Selection) {
  const node = selection.getRangeAt(0).commonAncestorContainer;
  return node.nodeType === Node.ELEMENT_NODE ? (node as Element) : node.parentElement;
}

export function capturePdfSelection({
  selection,
  url,
  documentTitle,
}: PdfSelectionOptions): CaptureContext | null {
  if (!selection || selection.rangeCount === 0 || selection.isCollapsed) return null;
  const selectedText = normalizeSelectedText(selection.toString());
  if (!selectedText) return null;
  const element = selectionElement(selection);
  const page = element?.closest<HTMLElement>('[data-pdf-page]');
  if (!page || element?.closest('[data-paper-clippy-root], [data-paper-clippy-host]')) return null;
  const pageNumber = Number(page.dataset.pdfPage);
  if (!Number.isInteger(pageNumber) || pageNumber < 1) return null;
  const surroundingText = normalizeSelectedText(
    page.querySelector<HTMLElement>('[data-pdf-text-layer]')?.innerText ||
      page.textContent ||
      selectedText,
  );
  return {
    selectedText,
    sourceKind: 'pdf',
    url,
    pageTitle: documentTitle,
    documentTitle,
    pdfPage: pageNumber,
    surroundingText,
  };
}

export function cropPdfRegion(
  canvas: HTMLCanvasElement,
  region: { x: number; y: number; width: number; height: number },
) {
  const x = Math.max(0, Math.floor(region.x));
  const y = Math.max(0, Math.floor(region.y));
  const width = Math.min(canvas.width - x, Math.max(1, Math.floor(region.width)));
  const height = Math.min(canvas.height - y, Math.max(1, Math.floor(region.height)));
  if (width <= 0 || height <= 0) return null;
  const output = document.createElement('canvas');
  output.width = width;
  output.height = height;
  const context = output.getContext('2d');
  if (!context) return null;
  context.drawImage(canvas, x, y, width, height, 0, 0, width, height);
  return output.toDataURL('image/png');
}
