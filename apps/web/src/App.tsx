import { useMemo, useReducer, useRef, useState } from 'react';
import type { CaptureContext, ChatRequest, LessonSpec } from '@paper-clippy/contract';
import { requestFollowUp, requestLesson } from './api/client';
import { SelectionAffordance } from './capture/SelectionAffordance';
import type { CapturedSelection } from './capture/selection';
import { useSelectionCapture } from './capture/use-selection-capture';
import { ChatPanel } from './chat/ChatPanel';
import { chatReducer, initialChatState } from './chat/chat-state';
import { OverlayShell } from './overlay/OverlayShell';
import type { ClippyState } from './overlay/ClippyCharacter';
import { ShadowOverlayHost } from './overlay/shadow-mount';
import { PdfReader } from './pdf/PdfReader';
import { NarrationBusImpl } from './voice/narration-bus';
import { useSpeechRecognition } from './voice/use-speech-recognition';
import { VoiceButton } from './voice/VoiceButton';

const newId = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;

export function App() {
  const [chat, dispatch] = useReducer(chatReducer, initialChatState);
  const [draft, setDraft] = useState('');
  const [context, setContext] = useState<CaptureContext | null>(null);
  const [lesson, setLesson] = useState<LessonSpec | null>(null);
  const [activity, setActivity] = useState<ClippyState>('idle');
  const [generationStatus, setGenerationStatus] = useState('Ready');
  const activeRequest = useRef<AbortController | null>(null);
  const narration = useMemo(() => new NarrationBusImpl(), []);
  const ordinarySelection = useSelectionCapture();
  const pdfMode = window.location.pathname === '/pdf';

  const submit = async (question: string) => {
    if (!context || chat.activeRequestId) return;
    const requestId = newId();
    dispatch({ type: 'submit', requestId, userMessageId: newId(), question, now: Date.now() });
    setDraft('');
    setActivity('thinking');
    setGenerationStatus(
      lesson ? 'Answering from the current lesson' : 'Building a safe visual lesson',
    );
    const abort = new AbortController();
    activeRequest.current = abort;
    try {
      if (!lesson) {
        const result = await requestLesson(context, question, abort.signal, (stage) =>
          setGenerationStatus(stage),
        );
        if (result.kind === 'lesson') {
          setLesson(result.lesson);
          dispatch({
            type: 'lesson',
            requestId,
            messageId: newId(),
            lesson: result.lesson,
            now: Date.now(),
          });
          setActivity('talking');
          await narration.speak(result.lesson.steps[0]!.id, result.lesson.steps[0]!.narration);
        } else {
          dispatch({ type: 'stream', requestId, chunk: result.message });
          dispatch({ type: 'complete', requestId });
        }
      } else {
        const history: ChatRequest['history'] = chat.messages.flatMap((message) =>
          message.kind === 'text' &&
          (message.role === 'user' || message.role === 'clippy') &&
          message.content
            ? [
                {
                  role: message.role === 'user' ? ('user' as const) : ('assistant' as const),
                  content: message.content,
                },
              ]
            : [],
        );
        const answer = await requestFollowUp(
          { context, question, lesson, currentStepId: lesson.steps[0]?.id, history },
          abort.signal,
        );
        dispatch({ type: 'stream', requestId, chunk: answer });
        dispatch({ type: 'complete', requestId });
        setActivity('talking');
        await narration.speak(`follow-up-${requestId}`, answer);
      }
      setGenerationStatus('Ready');
    } catch (error) {
      if (abort.signal.aborted) return;
      dispatch({
        type: 'fail',
        requestId,
        message:
          error instanceof Error ? error.message : 'Paper Clippy could not complete that request.',
      });
      setGenerationStatus('Request failed');
    } finally {
      if (activeRequest.current === abort) activeRequest.current = null;
      setActivity('idle');
    }
  };

  const voice = useSpeechRecognition({
    onFinal: (text) => void submit(text),
    onBargeIn: () => {
      narration.cancel();
      setActivity('listening');
    },
  });

  const chooseCapture = (capture: CapturedSelection) => {
    setContext(capture.context);
    setLesson(null);
    setDraft('Explain this selection step by step.');
    ordinarySelection.clearCapture();
  };

  const cancel = () => {
    const requestId = chat.activeRequestId;
    activeRequest.current?.abort();
    narration.cancel();
    if (requestId) dispatch({ type: 'cancel', requestId });
    setActivity('idle');
    setGenerationStatus('Stopped');
  };

  const overlayState: ClippyState = voice.isListening ? 'listening' : activity;

  return (
    <>
      <header className="site-header">
        <a href="/" className="brand">
          Paper Clippy
        </a>
        <nav aria-label="Reading modes">
          <a href="/">Sample article</a>
          <a href="/pdf">PDF reader</a>
        </nav>
      </header>
      <main className="reading-surface">
        {pdfMode ? (
          <PdfReader
            onCapture={(next) => {
              setContext(next);
              setLesson(null);
              setDraft('Explain this PDF selection.');
            }}
          />
        ) : (
          <article className="sample-article">
            <p className="eyebrow">Interactive reading demo</p>
            <h1>Why force changes motion</h1>
            <p>
              Newton’s second law says that the net force on an object equals its mass multiplied by
              its acceleration. The relationship is written as F = ma.
            </p>
            <h2>Think in cause and response</h2>
            <p>
              A larger force produces more acceleration when mass stays fixed. A larger mass
              produces less acceleration when the same force is applied. Select either sentence and
              ask Paper Clippy to teach it.
            </p>
          </article>
        )}
      </main>
      {!pdfMode && ordinarySelection.capture && (
        <SelectionAffordance capture={ordinarySelection.capture} onExplain={chooseCapture} />
      )}
      <ShadowOverlayHost>
        <OverlayShell state={overlayState}>
          <div className="capture-summary">
            <strong>{context ? 'Reading context ready' : 'Select text to begin'}</strong>
            {context && <q>{context.selectedText}</q>}
            <small>
              {context
                ? `${context.pageTitle}${context.pdfPage ? ` · page ${context.pdfPage}` : ''}`
                : 'Highlight a sentence on this page or open PDF mode.'}
            </small>
          </div>
          <p className="generation-status" role="status">
            {generationStatus}
          </p>
          <ChatPanel
            state={chat}
            dispatch={dispatch}
            draft={draft}
            onDraftChange={setDraft}
            onSubmit={(question) => void submit(question)}
            onRetry={(question) => void submit(question)}
            onCancel={cancel}
            disabled={!context}
            voiceControl={
              <VoiceButton
                status={voice.status}
                interim={voice.interim}
                start={voice.start}
                stop={voice.stop}
                errorMessage={voice.errorMessage}
              />
            }
          />
        </OverlayShell>
      </ShadowOverlayHost>
    </>
  );
}
