import { describe, expect, it } from 'vitest';
import { parseSseBlock } from './client';

describe('parseSseBlock', () => {
  it('parses named JSON events', () => {
    expect(parseSseBlock('event: status\ndata: {"stage":"generating"}')).toEqual({
      event: 'status',
      data: { stage: 'generating' },
    });
  });

  it('rejects invalid event data', () => {
    expect(parseSseBlock('event: lesson\ndata: not-json')).toBeNull();
  });
});
