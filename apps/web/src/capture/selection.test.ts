import { beforeEach, describe, expect, it, vi } from 'vitest';
import { captureSelection } from './selection';

function select(start: Node, startOffset: number, end: Node, endOffset: number) {
  const range = document.createRange();
  range.setStart(start, startOffset);
  range.setEnd(end, endOffset);
  range.getBoundingClientRect = vi.fn(() => ({
    top: 10,
    left: 20,
    right: 120,
    bottom: 34,
    width: 100,
    height: 24,
    x: 20,
    y: 10,
    toJSON: () => ({}),
  }));
  const selection = window.getSelection()!;
  selection.removeAllRanges();
  selection.addRange(range);
  return selection;
}

describe('captureSelection', () => {
  beforeEach(() => {
    document.title = 'Test article';
    document.body.innerHTML =
      '<main><h2>Forces</h2><p id="p">A force changes <em>an object’s motion</em> over time.</p></main>';
    window.getSelection()?.removeAllRanges();
  });

  it('captures text and source context', () => {
    const text = document.querySelector('#p')!.firstChild!;
    const selection = select(text, 2, text, 7);
    const result = captureSelection({ selection, locationHref: 'https://example.test/article' });
    expect(result?.context).toMatchObject({
      selectedText: 'force',
      heading: 'Forces',
      pageTitle: 'Test article',
      url: 'https://example.test/article',
      sourceKind: 'page',
    });
    expect(result?.context.surroundingText).toContain('object’s motion');
  });

  it('normalizes a cross-element selection', () => {
    const paragraph = document.querySelector('#p')!;
    const selection = select(paragraph.firstChild!, 2, paragraph.lastChild!, 5);
    expect(captureSelection({ selection })?.context.selectedText).toBe(
      'force changes an object’s motion over',
    );
  });

  it('returns null for empty selections', () => {
    expect(captureSelection({ selection: window.getSelection() })).toBeNull();
  });

  it('ignores selections inside the overlay', () => {
    document.body.innerHTML =
      '<div data-paper-clippy-root><p id="inside">Private overlay text</p></div>';
    const text = document.querySelector('#inside')!.firstChild!;
    expect(captureSelection({ selection: select(text, 0, text, 7) })).toBeNull();
  });
});
