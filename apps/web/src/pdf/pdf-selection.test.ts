import { beforeEach, describe, expect, it } from 'vitest';
import { capturePdfSelection } from './pdf-selection';

function selectAcross(start: Text, startOffset: number, end: Text, endOffset: number) {
  const range = document.createRange();
  range.setStart(start, startOffset);
  range.setEnd(end, endOffset);
  const selection = window.getSelection()!;
  selection.removeAllRanges();
  selection.addRange(range);
  return selection;
}

describe('capturePdfSelection', () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <article data-pdf-page="3">
        <div data-pdf-text-layer><span id="line-one">Newton’s second</span> <span id="line-two">law connects force and motion.</span></div>
      </article>`;
    window.getSelection()?.removeAllRanges();
  });

  it('maps a cross-line text-layer selection to shared capture context', () => {
    const first = document.querySelector('#line-one')!.firstChild as Text;
    const second = document.querySelector('#line-two')!.firstChild as Text;
    const result = capturePdfSelection({
      selection: selectAcross(first, 0, second, 3),
      url: 'https://example.test/fixture.pdf',
      documentTitle: 'Legal generated fixture',
    });
    expect(result).toMatchObject({
      selectedText: 'Newton’s second law',
      sourceKind: 'pdf',
      pdfPage: 3,
      documentTitle: 'Legal generated fixture',
    });
    expect(result?.surroundingText).toContain('force and motion');
  });

  it('rejects selections outside a numbered PDF page', () => {
    document.body.innerHTML = '<p id="outside">Outside text</p>';
    const text = document.querySelector('#outside')!.firstChild as Text;
    expect(
      capturePdfSelection({
        selection: selectAcross(text, 0, text, 7),
        url: 'x',
        documentTitle: 'x',
      }),
    ).toBeNull();
  });
});
