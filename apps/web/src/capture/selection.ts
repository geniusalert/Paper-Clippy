import type { CaptureContext } from '@paper-clippy/contract';

export interface CapturedSelection {
  context: CaptureContext;
  rect: { top: number; left: number; right: number; bottom: number; width: number; height: number };
}

interface CaptureOptions {
  selection?: Selection | null;
  document?: Document;
  locationHref?: string;
}

const BLOCK_SELECTOR = 'p,li,blockquote,pre,td,th,figcaption,article,section';
const HEADING_SELECTOR = 'h1,h2,h3,h4,h5,h6';

export function normalizeSelectedText(value: string) {
  return value.replace(/\s+/g, ' ').trim();
}

function asElement(node: Node | null): Element | null {
  if (!node) return null;
  return node.nodeType === Node.ELEMENT_NODE ? (node as Element) : node.parentElement;
}

function findHeading(anchor: Element, doc: Document): string | undefined {
  const sectionHeading = anchor
    .closest('section,article')
    ?.querySelector(HEADING_SELECTOR)?.textContent;
  if (sectionHeading?.trim()) return normalizeSelectedText(sectionHeading);

  let cursor: Element | null = anchor.closest(BLOCK_SELECTOR) ?? anchor;
  while (cursor) {
    let sibling = cursor.previousElementSibling;
    while (sibling) {
      if (sibling.matches(HEADING_SELECTOR))
        return normalizeSelectedText(sibling.textContent ?? '');
      const nested = sibling.querySelector(HEADING_SELECTOR);
      if (nested) return normalizeSelectedText(nested.textContent ?? '');
      sibling = sibling.previousElementSibling;
    }
    cursor = cursor.parentElement;
  }

  const first = doc.querySelector(HEADING_SELECTOR)?.textContent;
  return first?.trim() ? normalizeSelectedText(first) : undefined;
}

export function captureSelection(options: CaptureOptions = {}): CapturedSelection | null {
  const doc = options.document ?? document;
  const selection = options.selection ?? doc.defaultView?.getSelection();
  if (!selection || selection.rangeCount === 0 || selection.isCollapsed) return null;

  const selectedText = normalizeSelectedText(selection.toString());
  if (!selectedText) return null;

  const range = selection.getRangeAt(0);
  const anchor = asElement(range.commonAncestorContainer);
  if (!anchor || anchor.closest('[data-paper-clippy-root], [data-paper-clippy-host]')) return null;

  const block = anchor.closest(BLOCK_SELECTOR);
  const surroundingText = normalizeSelectedText(
    block?.textContent ?? anchor.textContent ?? selectedText,
  ).slice(0, 30_000);
  const rect = range.getBoundingClientRect();
  const heading = findHeading(anchor, doc);
  const base = {
    selectedText,
    sourceKind: 'page' as const,
    url: options.locationHref ?? doc.defaultView?.location.href ?? 'about:blank',
    pageTitle: doc.title || 'Untitled page',
    surroundingText,
  };
  const context: CaptureContext = heading ? { ...base, heading } : base;

  return {
    context,
    rect: {
      top: rect.top,
      left: rect.left,
      right: rect.right,
      bottom: rect.bottom,
      width: rect.width,
      height: rect.height,
    },
  };
}
