import { useRef } from 'react';
import type { SpeechStatus } from './use-speech-recognition';

interface VoiceButtonProps {
  status: SpeechStatus;
  interim: string;
  start: () => boolean;
  stop: () => void;
  errorMessage: string | null;
}

export function VoiceButton({ status, interim, start, stop, errorMessage }: VoiceButtonProps) {
  const downAtRef = useRef(0);
  const pointerUsedRef = useRef(false);
  const listening = status === 'listening';

  return (
    <div className="voice-control">
      <button
        type="button"
        className={listening ? 'mic-button is-listening' : 'mic-button'}
        aria-label={listening ? 'Stop listening' : 'Talk to Paper Clippy'}
        aria-pressed={listening}
        disabled={status === 'unsupported' || status === 'denied'}
        onPointerDown={() => {
          pointerUsedRef.current = true;
          downAtRef.current = performance.now();
          if (!listening) start();
        }}
        onPointerUp={() => {
          if (performance.now() - downAtRef.current >= 250) stop();
        }}
        onPointerCancel={stop}
        onClick={(event) => {
          if (pointerUsedRef.current && event.detail > 0) {
            pointerUsedRef.current = false;
            return;
          }
          if (listening) stop();
          else start();
        }}
      >
        <span aria-hidden="true">{listening ? '■' : '●'}</span>
      </button>
      {listening && (
        <span className="listening-label" role="status">
          Listening{interim ? `: ${interim}` : '…'}
        </span>
      )}
      {errorMessage && (
        <span className="voice-error" role="status">
          {errorMessage}
        </span>
      )}
    </div>
  );
}
