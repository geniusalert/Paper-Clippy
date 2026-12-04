import type { Dispatch, FormEvent, ReactNode } from 'react';
import type { ChatAction, ChatState } from './chat-state';
import { transcriptAsMarkdown } from './chat-state';

interface ChatPanelProps {
  state: ChatState;
  dispatch: Dispatch<ChatAction>;
  draft: string;
  onDraftChange: (value: string) => void;
  onSubmit: (question: string) => void;
  onRetry: (question: string) => void;
  onCancel: () => void;
  voiceControl?: ReactNode;
  disabled?: boolean;
}

function downloadTranscript(state: ChatState) {
  const blob = new Blob([transcriptAsMarkdown(state.messages)], { type: 'text/markdown' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'paper-clippy-transcript.md';
  anchor.click();
  URL.revokeObjectURL(url);
}

export function ChatPanel({
  state,
  dispatch,
  draft,
  onDraftChange,
  onSubmit,
  onRetry,
  onCancel,
  voiceControl,
  disabled = false,
}: ChatPanelProps) {
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const question = draft.trim();
    if (!question || disabled || state.activeRequestId) return;
    onSubmit(question);
  };

  return (
    <section className="chat-panel" aria-label="Conversation with Paper Clippy">
      <div className="chat-actions">
        <span>{state.messages.length} messages</span>
        <button type="button" onClick={() => downloadTranscript(state)}>
          Export transcript
        </button>
      </div>
      <ol className="chat-transcript" aria-live="polite" aria-relevant="additions text">
        {state.messages.map((message) => (
          <li
            key={message.id}
            className={`chat-message chat-message--${message.role}`}
            data-status={message.status}
          >
            {message.kind === 'text' ? (
              <>
                <span className="message-speaker">
                  {message.role === 'user' ? 'You' : message.role === 'clippy' ? 'Clippy' : 'Tip'}
                </span>
                <p>
                  {message.content || (message.status === 'pending' ? 'Thinking…' : 'No response')}
                </p>
                {message.status === 'error' && message.retryQuestion && (
                  <button type="button" onClick={() => onRetry(message.retryQuestion!)}>
                    Retry
                  </button>
                )}
                {message.status === 'cancelled' && <small>Response stopped.</small>}
              </>
            ) : (
              <article className="lesson-card">
                <span className="message-speaker">Visual lesson</span>
                <h3>{message.lesson.concept}</h3>
                <p>{message.lesson.summary}</p>
                <div className="lesson-mode-tabs" role="group" aria-label="Lesson mode">
                  {(['explore', 'whiteboard'] as const).map((mode) => (
                    <button
                      type="button"
                      key={mode}
                      aria-pressed={message.mode === mode}
                      onClick={() => dispatch({ type: 'select-mode', messageId: message.id, mode })}
                    >
                      {mode === 'explore' ? 'Explore' : 'Whiteboard'}
                    </button>
                  ))}
                </div>
                <div className="renderer-placeholder" role="status">
                  {message.mode === 'explore'
                    ? 'Interactive Explore renderer connects in Agent 2.'
                    : 'Step-by-step Whiteboard renderer connects in Agent 2.'}
                </div>
              </article>
            )}
          </li>
        ))}
      </ol>
      <form className="chat-composer" onSubmit={submit}>
        <label htmlFor="clippy-question">Ask about the selected text</label>
        <div className="composer-row">
          <textarea
            id="clippy-question"
            value={draft}
            onChange={(event) => onDraftChange(event.target.value)}
            rows={2}
            disabled={disabled}
            placeholder="Why does this work?"
          />
          {voiceControl}
          <button
            type="submit"
            disabled={disabled || !draft.trim() || Boolean(state.activeRequestId)}
          >
            Send
          </button>
        </div>
        {state.activeRequestId && (
          <button type="button" className="cancel-response" onClick={onCancel}>
            Stop response
          </button>
        )}
      </form>
    </section>
  );
}
