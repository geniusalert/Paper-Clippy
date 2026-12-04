import type { ChatRequest } from '@paper-clippy/contract';
import type { LlmClient, PromptMessage } from '../providers/provider-types.js';

export function buildChatPrompt(request: ChatRequest): PromptMessage[] {
  const step = request.lesson?.steps.find((candidate) => candidate.id === request.currentStepId);
  const grounding = [
    `Selected text: ${request.context.selectedText}`,
    `Surrounding context: ${request.context.surroundingText}`,
    request.lesson ? `Current lesson: ${request.lesson.concept} — ${request.lesson.summary}` : '',
    step ? `Current step: ${step.title}\nNarration: ${step.narration}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  return [
    {
      role: 'system',
      content: `You are Paper Clippy, a patient teacher. Answer from the supplied reading and current lesson. If evidence is missing, say so. Keep the answer under 180 words.\n\n${grounding}`,
    },
    ...request.history,
    { role: 'user', content: request.question },
  ];
}

export class ChatService {
  constructor(private readonly llm: LlmClient) {}

  answer(request: ChatRequest, signal?: AbortSignal) {
    return this.llm.generateText(buildChatPrompt(request), signal);
  }
}
