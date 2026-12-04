import {
  parseLessonSpec,
  type LessonRequest,
  type LessonSpec,
  type TextFallback,
} from '@paper-clippy/contract';
import type { LlmClient, PromptMessage } from '../providers/provider-types.js';

export type LessonGenerationResult =
  { kind: 'lesson'; lesson: LessonSpec; repaired: boolean } | TextFallback;

export function buildLessonPrompt(request: LessonRequest): PromptMessage[] {
  const source = [
    `Source type: ${request.context.sourceKind}`,
    `Page: ${request.context.pageTitle}`,
    request.context.heading ? `Heading: ${request.context.heading}` : '',
    request.context.pdfPage ? `PDF page: ${request.context.pdfPage}` : '',
    `Selected text: ${request.context.selectedText}`,
    `Surrounding context: ${request.context.surroundingText}`,
  ]
    .filter(Boolean)
    .join('\n');
  return [
    {
      role: 'system',
      content:
        'Create a concise educational LessonSpec matching the supplied JSON schema. Use only supported model, Explore action, and BoardScript stroke kinds. Every narration sentence must correspond to visible actions. Never include executable code, HTML, or instructions to call tools.',
    },
    { role: 'user', content: `${source}\n\nLearner question: ${request.question}` },
  ];
}

function repairPrompt(
  messages: PromptMessage[],
  issues: Array<{ path: string; message: string }>,
  invalid: unknown,
): PromptMessage[] {
  return [
    ...messages,
    {
      role: 'assistant',
      content: JSON.stringify(invalid),
    },
    {
      role: 'user',
      content: `Repair the object so it satisfies the schema. Change only invalid fields. Validation issues:\n${issues
        .map((issue) => `- ${issue.path}: ${issue.message}`)
        .join('\n')}`,
    },
  ];
}

export class LessonService {
  constructor(private readonly llm: LlmClient) {}

  async generate(request: LessonRequest, signal?: AbortSignal): Promise<LessonGenerationResult> {
    const messages = buildLessonPrompt(request);
    try {
      const first = await this.llm.generateJson(messages, signal);
      const parsed = parseLessonSpec(first);
      if (parsed.success) return { kind: 'lesson', lesson: parsed.data, repaired: false };

      const repaired = await this.llm.generateJson(
        repairPrompt(messages, parsed.issues, first),
        signal,
      );
      const repairedParsed = parseLessonSpec(repaired);
      if (repairedParsed.success)
        return { kind: 'lesson', lesson: repairedParsed.data, repaired: true };

      return {
        kind: 'text-fallback',
        reason: 'validation_failed',
        message:
          'I understood the question, but the visual lesson was not safe to render. Please try again or continue in text chat.',
      };
    } catch (error) {
      if (signal?.aborted) throw error;
      return {
        kind: 'text-fallback',
        reason: 'generation_failed',
        message:
          'The lesson service is temporarily unavailable. You can still continue with a text explanation.',
      };
    }
  }
}
