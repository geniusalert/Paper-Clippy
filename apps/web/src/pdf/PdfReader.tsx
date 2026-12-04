import { useEffect, useRef, useState } from 'react';
import type { CaptureContext } from '@paper-clippy/contract';
import * as pdfjs from 'pdfjs-dist';
import { capturePdfSelection } from './pdf-selection';

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url,
).toString();

interface RenderedPage {
  pageNumber: number;
  text: string[];
  canvas: HTMLCanvasElement;
}

export function PdfReader({ onCapture }: { onCapture: (context: CaptureContext) => void }) {
  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('PDF document');
  const [pages, setPages] = useState<RenderedPage[]>([]);
  const [status, setStatus] = useState('Enter a public PDF URL to begin.');
  const renderToken = useRef(0);

  const load = async () => {
    const token = ++renderToken.current;
    setStatus('Loading PDF…');
    setPages([]);
    try {
      const document = await pdfjs.getDocument(url).promise;
      if (token !== renderToken.current) return;
      const metadata = await document.getMetadata().catch(() => null);
      const metadataTitle =
        metadata?.info && 'Title' in metadata.info ? String(metadata.info.Title || '') : '';
      if (metadataTitle) setTitle(metadataTitle);
      const rendered: RenderedPage[] = [];
      for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
        const page = await document.getPage(pageNumber);
        const viewport = page.getViewport({ scale: 1.25 });
        const canvas = window.document.createElement('canvas');
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        const context = canvas.getContext('2d');
        if (!context) throw new Error('Canvas is unavailable');
        await page.render({ canvas, canvasContext: context, viewport }).promise;
        const textContent = await page.getTextContent();
        const text = textContent.items
          .map((item) => ('str' in item ? item.str : ''))
          .filter(Boolean);
        rendered.push({ pageNumber, text, canvas });
      }
      if (token !== renderToken.current) return;
      setPages(rendered);
      setStatus(
        `${rendered.length} page${rendered.length === 1 ? '' : 's'} ready. Select text to explain it.`,
      );
    } catch {
      if (token !== renderToken.current) return;
      setStatus('This PDF could not be loaded. Check the URL and its cross-origin permissions.');
    }
  };

  useEffect(
    () => () => {
      renderToken.current += 1;
    },
    [],
  );

  const capture = () => {
    const context = capturePdfSelection({
      selection: window.getSelection(),
      url,
      documentTitle: title,
    });
    if (context) onCapture(context);
  };

  return (
    <section className="pdf-reader" aria-label="PDF reading mode">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void load();
        }}
      >
        <label htmlFor="pdf-url">PDF URL</label>
        <div className="pdf-url-row">
          <input
            id="pdf-url"
            type="url"
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            required
            placeholder="https://example.org/paper.pdf"
          />
          <button type="submit">Open PDF</button>
        </div>
      </form>
      <p role="status">{status}</p>
      <div className="pdf-pages" onPointerUp={capture}>
        {pages.map((page) => (
          <article
            key={page.pageNumber}
            data-pdf-page={page.pageNumber}
            aria-label={`PDF page ${page.pageNumber}`}
          >
            <PdfCanvas canvas={page.canvas} />
            <div data-pdf-text-layer className="pdf-text-layer">
              {page.text.map((text, index) => (
                <span key={`${page.pageNumber}-${index}`}>{text} </span>
              ))}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function PdfCanvas({ canvas }: { canvas: HTMLCanvasElement }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const target = ref.current;
    const context = target?.getContext('2d');
    if (!target || !context) return;
    target.width = canvas.width;
    target.height = canvas.height;
    context.drawImage(canvas, 0, 0);
  }, [canvas]);
  return <canvas ref={ref} aria-hidden="true" />;
}
