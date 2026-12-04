import { describe, expect, it } from 'vitest';
import { CaptureContextSchema, LessonRequestSchema, TtsRequestSchema } from './capture';

const pageCapture = {
  selectedText: 'Force equals mass times acceleration.',
  sourceKind: 'page' as const,
  url: 'https://example.test/physics',
  pageTitle: 'Physics notes',
  heading: 'Newton’s laws',
  surroundingText: 'A force changes motion. Force equals mass times acceleration.',
};

describe('capture and API contracts', () => {
  it('accepts an ordinary page capture', () => {
    expect(CaptureContextSchema.parse(pageCapture)).toEqual(pageCapture);
  });

  it('requires a page number for PDF selections', () => {
    const result = CaptureContextSchema.safeParse({ ...pageCapture, sourceKind: 'pdf' });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.issues[0]?.path).toEqual(['pdfPage']);
  });

  it('normalizes lesson questions and defaults stream to false', () => {
    const result = LessonRequestSchema.parse({
      context: pageCapture,
      question: '  Explain this  ',
    });
    expect(result.question).toBe('Explain this');
    expect(result.stream).toBe(false);
  });

  it('rejects oversized narration requests', () => {
    expect(TtsRequestSchema.safeParse({ text: 'x'.repeat(4_001) }).success).toBe(false);
  });
});
