import { describe, expect, it } from 'vitest';
import { newtonLesson } from '@paper-clippy/contract';
import { chatReducer, initialChatState, transcriptAsMarkdown } from './chat-state';

const submit = {
  type: 'submit' as const,
  requestId: 'r1',
  userMessageId: 'u1',
  question: 'Explain force',
  now: 1,
};

describe('chatReducer', () => {
  it('streams chunks and completes one request', () => {
    let state = chatReducer(initialChatState, submit);
    state = chatReducer(state, { type: 'stream', requestId: 'r1', chunk: 'Force ' });
    state = chatReducer(state, { type: 'stream', requestId: 'r1', chunk: 'changes motion.' });
    state = chatReducer(state, { type: 'complete', requestId: 'r1' });
    expect(state.activeRequestId).toBeNull();
    expect(state.messages.at(-1)).toMatchObject({
      content: 'Force changes motion.',
      status: 'complete',
    });
  });

  it('ignores stale stream chunks after cancellation', () => {
    let state = chatReducer(initialChatState, submit);
    state = chatReducer(state, { type: 'cancel', requestId: 'r1' });
    state = chatReducer(state, { type: 'stream', requestId: 'r1', chunk: 'late' });
    expect(state.messages.at(-1)).toMatchObject({ content: '', status: 'cancelled' });
  });

  it('stores retry context on failure', () => {
    let state = chatReducer(initialChatState, submit);
    state = chatReducer(state, { type: 'fail', requestId: 'r1', message: 'Could not connect.' });
    expect(state.messages.at(-1)).toMatchObject({
      retryQuestion: 'Explain force',
      status: 'error',
    });
  });

  it('replaces a pending response with a lesson card and switches mode', () => {
    let state = chatReducer(initialChatState, submit);
    state = chatReducer(state, {
      type: 'lesson',
      requestId: 'r1',
      messageId: 'l1',
      lesson: newtonLesson,
      now: 2,
    });
    state = chatReducer(state, { type: 'select-mode', messageId: 'l1', mode: 'explore' });
    expect(state.messages.at(-1)).toMatchObject({ kind: 'lesson-card', mode: 'explore' });
  });

  it('exports readable Markdown', () => {
    const state = chatReducer(initialChatState, submit);
    expect(transcriptAsMarkdown(state.messages)).toContain('**You:** Explain force');
  });
});
