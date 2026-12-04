import type { LessonSpec } from '@paper-clippy/contract';

export type LessonMode = 'explore' | 'whiteboard';
export type MessageStatus = 'pending' | 'streaming' | 'complete' | 'error' | 'cancelled';

interface BaseMessage {
  id: string;
  createdAt: number;
  status: MessageStatus;
}

export interface TextMessage extends BaseMessage {
  kind: 'text';
  role: 'user' | 'clippy' | 'system';
  content: string;
  retryQuestion?: string;
}

export interface LessonCardMessage extends BaseMessage {
  kind: 'lesson-card';
  role: 'clippy';
  lesson: LessonSpec;
  mode: LessonMode;
}

export type ChatMessage = TextMessage | LessonCardMessage;

export interface ChatState {
  messages: ChatMessage[];
  activeRequestId: string | null;
}

export type ChatAction =
  | { type: 'submit'; requestId: string; userMessageId: string; question: string; now: number }
  | { type: 'stream'; requestId: string; chunk: string }
  | { type: 'complete'; requestId: string; content?: string }
  | { type: 'lesson'; requestId: string; messageId: string; lesson: LessonSpec; now: number }
  | { type: 'fail'; requestId: string; message: string }
  | { type: 'cancel'; requestId: string }
  | { type: 'select-mode'; messageId: string; mode: LessonMode };

export const initialChatState: ChatState = {
  messages: [
    {
      id: 'welcome',
      kind: 'text',
      role: 'system',
      content:
        'Select something you are reading, then type or hold the microphone to ask about it.',
      status: 'complete',
      createdAt: 0,
    },
  ],
  activeRequestId: null,
};

export function chatReducer(state: ChatState, action: ChatAction): ChatState {
  switch (action.type) {
    case 'submit': {
      if (state.activeRequestId) return state;
      return {
        activeRequestId: action.requestId,
        messages: [
          ...state.messages,
          {
            id: action.userMessageId,
            kind: 'text',
            role: 'user',
            content: action.question,
            status: 'complete',
            createdAt: action.now,
          },
          {
            id: action.requestId,
            kind: 'text',
            role: 'clippy',
            content: '',
            status: 'pending',
            createdAt: action.now,
            retryQuestion: action.question,
          },
        ],
      };
    }
    case 'stream':
      if (state.activeRequestId !== action.requestId) return state;
      return {
        ...state,
        messages: state.messages.map((message) =>
          message.id === action.requestId && message.kind === 'text'
            ? { ...message, content: message.content + action.chunk, status: 'streaming' }
            : message,
        ),
      };
    case 'complete':
      if (state.activeRequestId !== action.requestId) return state;
      return {
        activeRequestId: null,
        messages: state.messages.map((message) =>
          message.id === action.requestId && message.kind === 'text'
            ? { ...message, content: action.content ?? message.content, status: 'complete' }
            : message,
        ),
      };
    case 'lesson':
      if (state.activeRequestId !== action.requestId) return state;
      return {
        activeRequestId: null,
        messages: [
          ...state.messages.filter((message) => message.id !== action.requestId),
          {
            id: action.messageId,
            kind: 'lesson-card',
            role: 'clippy',
            lesson: action.lesson,
            mode: 'whiteboard',
            status: 'complete',
            createdAt: action.now,
          },
        ],
      };
    case 'fail':
      if (state.activeRequestId !== action.requestId) return state;
      return {
        activeRequestId: null,
        messages: state.messages.map((message) =>
          message.id === action.requestId && message.kind === 'text'
            ? { ...message, content: action.message, status: 'error' }
            : message,
        ),
      };
    case 'cancel':
      if (state.activeRequestId !== action.requestId) return state;
      return {
        activeRequestId: null,
        messages: state.messages.map((message) =>
          message.id === action.requestId ? { ...message, status: 'cancelled' } : message,
        ),
      };
    case 'select-mode':
      return {
        ...state,
        messages: state.messages.map((message) =>
          message.id === action.messageId && message.kind === 'lesson-card'
            ? { ...message, mode: action.mode }
            : message,
        ),
      };
    default:
      return state;
  }
}

export function transcriptAsMarkdown(messages: ChatMessage[]) {
  return messages
    .map((message) => {
      if (message.kind === 'lesson-card') {
        return `## Clippy lesson: ${message.lesson.concept}\n\n${message.lesson.summary}`;
      }
      const speaker =
        message.role === 'user' ? 'You' : message.role === 'clippy' ? 'Clippy' : 'System';
      return `**${speaker}:** ${message.content}`;
    })
    .join('\n\n');
}
