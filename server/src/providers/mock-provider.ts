import { lessonFixtures, type CaptureContext } from '@paper-clippy/contract';
import type { LlmClient, PromptMessage } from './provider-types.js';

function chooseFixture(text: string) {
  const normalized = text.toLowerCase();
  if (normalized.includes('derivative') || normalized.includes('slope')) return lessonFixtures[1];
  if (normalized.includes('binary') || normalized.includes('search')) return lessonFixtures[2];
  if (normalized.includes('network') || normalized.includes('neural')) return lessonFixtures[3];
  return lessonFixtures[0];
}

export class MockLlmClient implements LlmClient {
  async generateJson(messages: PromptMessage[]): Promise<unknown> {
    return structuredClone(chooseFixture(messages.map((message) => message.content).join(' ')));
  }

  async generateText(messages: PromptMessage[]): Promise<string> {
    const user =
      [...messages].reverse().find((message) => message.role === 'user')?.content ?? 'this idea';
    return `The key idea is to connect the selected evidence to the current lesson step. In mock mode, I would unpack “${user.slice(0, 120)}” one relationship at a time.`;
  }
}

export function contextSummary(context: CaptureContext) {
  return [context.heading, context.selectedText, context.surroundingText]
    .filter(Boolean)
    .join('\n');
}
