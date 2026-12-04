import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  useSpeechRecognition,
  type RecognitionEventLike,
  type SpeechRecognitionLike,
} from './use-speech-recognition';

class FakeRecognition implements SpeechRecognitionLike {
  continuous = false;
  interimResults = false;
  lang = '';
  onresult: SpeechRecognitionLike['onresult'] = null;
  onerror: SpeechRecognitionLike['onerror'] = null;
  onend: SpeechRecognitionLike['onend'] = null;
  start = vi.fn();
  stop = vi.fn(() => this.onend?.());
  abort = vi.fn();

  result(transcript: string, isFinal: boolean) {
    this.onresult?.({
      results: [{ 0: { transcript }, length: 1, isFinal }],
    } as RecognitionEventLike);
  }
}

afterEach(() => vi.useRealTimers());

describe('useSpeechRecognition', () => {
  it('reports unsupported browsers without blocking typed input', () => {
    const { result } = renderHook(() =>
      useSpeechRecognition({ factory: () => null, onFinal: vi.fn(), onBargeIn: vi.fn() }),
    );
    expect(result.current.status).toBe('unsupported');
    expect(result.current.errorMessage).toContain('still type');
  });

  it('publishes interim text then submits final text on end', () => {
    const recognition = new FakeRecognition();
    const onFinal = vi.fn();
    const onBargeIn = vi.fn();
    const { result } = renderHook(() =>
      useSpeechRecognition({ factory: () => recognition, onFinal, onBargeIn }),
    );
    act(() => result.current.start());
    expect(onBargeIn).toHaveBeenCalledOnce();
    act(() => recognition.result('explain', false));
    expect(result.current.interim).toBe('explain');
    act(() => recognition.result('explain force', true));
    act(() => recognition.onend?.());
    expect(onFinal).toHaveBeenCalledWith('explain force');
    expect(result.current.status).toBe('idle');
  });

  it('auto-stops after silence', () => {
    vi.useFakeTimers();
    const recognition = new FakeRecognition();
    const { result } = renderHook(() =>
      useSpeechRecognition({
        factory: () => recognition,
        onFinal: vi.fn(),
        onBargeIn: vi.fn(),
        silenceMs: 500,
      }),
    );
    act(() => result.current.start());
    act(() => vi.advanceTimersByTime(500));
    expect(recognition.stop).toHaveBeenCalledOnce();
  });

  it('maps permission errors to a denied state', () => {
    const recognition = new FakeRecognition();
    const { result } = renderHook(() =>
      useSpeechRecognition({ factory: () => recognition, onFinal: vi.fn(), onBargeIn: vi.fn() }),
    );
    act(() => result.current.start());
    act(() => recognition.onerror?.({ error: 'not-allowed' }));
    expect(result.current.status).toBe('denied');
  });
});
