import { useCallback, useEffect, useRef, useState } from 'react';

export type SpeechStatus = 'idle' | 'listening' | 'unsupported' | 'denied' | 'error';

export interface RecognitionResultLike {
  isFinal: boolean;
  0: { transcript: string };
  length: number;
}

export interface RecognitionEventLike {
  results: ArrayLike<RecognitionResultLike>;
}

export interface RecognitionErrorLike {
  error: string;
}

export interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: RecognitionEventLike) => void) | null;
  onerror: ((event: RecognitionErrorLike) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

export type RecognitionFactory = () => SpeechRecognitionLike | null;

interface SpeechRecognitionOptions {
  factory?: RecognitionFactory;
  onFinal: (text: string) => void;
  onBargeIn: () => void;
  silenceMs?: number;
  language?: string;
}

declare global {
  interface Window {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  }
}

function browserRecognitionFactory(): SpeechRecognitionLike | null {
  const Constructor = window.SpeechRecognition ?? window.webkitSpeechRecognition;
  return Constructor ? new Constructor() : null;
}

export function useSpeechRecognition({
  factory = browserRecognitionFactory,
  onFinal,
  onBargeIn,
  silenceMs = 1_800,
  language = 'en-US',
}: SpeechRecognitionOptions) {
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const finalRef = useRef('');
  const silenceTimerRef = useRef<number | undefined>(undefined);
  const [status, setStatus] = useState<SpeechStatus>(() => (factory() ? 'idle' : 'unsupported'));
  const [interim, setInterim] = useState('');
  const onFinalRef = useRef(onFinal);

  useEffect(() => {
    onFinalRef.current = onFinal;
  }, [onFinal]);

  const clearSilenceTimer = useCallback(() => window.clearTimeout(silenceTimerRef.current), []);

  const stop = useCallback(() => {
    clearSilenceTimer();
    recognitionRef.current?.stop();
  }, [clearSilenceTimer]);

  const resetSilenceTimer = useCallback(() => {
    clearSilenceTimer();
    silenceTimerRef.current = window.setTimeout(stop, silenceMs);
  }, [clearSilenceTimer, silenceMs, stop]);

  const start = useCallback(() => {
    if (status === 'unsupported' || status === 'denied' || status === 'listening') return false;
    const recognition = factory();
    if (!recognition) {
      setStatus('unsupported');
      return false;
    }
    onBargeIn();
    finalRef.current = '';
    setInterim('');
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = language;
    recognition.onresult = (event) => {
      let nextInterim = '';
      for (let index = 0; index < event.results.length; index += 1) {
        const result = event.results[index];
        if (!result) continue;
        const transcript = result[0]?.transcript ?? '';
        if (result.isFinal) finalRef.current += `${transcript} `;
        else nextInterim += transcript;
      }
      setInterim(nextInterim.trim());
      resetSilenceTimer();
    };
    recognition.onerror = (event) => {
      clearSilenceTimer();
      setStatus(
        event.error === 'not-allowed' || event.error === 'service-not-allowed' ? 'denied' : 'error',
      );
    };
    recognition.onend = () => {
      clearSilenceTimer();
      recognitionRef.current = null;
      setInterim('');
      setStatus((current) => (current === 'denied' || current === 'error' ? current : 'idle'));
      const finalText = finalRef.current.replace(/\s+/g, ' ').trim();
      finalRef.current = '';
      if (finalText) onFinalRef.current(finalText);
    };
    recognitionRef.current = recognition;
    setStatus('listening');
    recognition.start();
    resetSilenceTimer();
    return true;
  }, [clearSilenceTimer, factory, language, onBargeIn, resetSilenceTimer, status]);

  useEffect(
    () => () => {
      clearSilenceTimer();
      recognitionRef.current?.abort();
    },
    [clearSilenceTimer],
  );

  return {
    status,
    interim,
    isListening: status === 'listening',
    start,
    stop,
    errorMessage:
      status === 'unsupported'
        ? 'Speech input is unavailable in this browser. You can still type your question.'
        : status === 'denied'
          ? 'Microphone permission was denied. Allow it in browser settings or type instead.'
          : status === 'error'
            ? 'Speech input stopped unexpectedly. Try again or type your question.'
            : null,
  };
}
