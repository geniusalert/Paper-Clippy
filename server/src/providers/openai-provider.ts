import OpenAI from 'openai';
import { LessonSpecSchema } from '@paper-clippy/contract';
import { z } from 'zod';
import type { LlmClient, PromptMessage, TtsAudio, TtsProvider } from './provider-types.js';

export class OpenAiProvider implements LlmClient, TtsProvider {
  private readonly client: OpenAI;

  constructor(
    apiKey: string,
    private readonly model: string,
  ) {
    this.client = new OpenAI({ apiKey });
  }

  async generateJson(messages: PromptMessage[], signal?: AbortSignal): Promise<unknown> {
    const response = await this.client.chat.completions.create(
      {
        model: this.model,
        messages,
        response_format: {
          type: 'json_schema',
          json_schema: {
            name: 'paper_clippy_lesson',
            strict: true,
            schema: z.toJSONSchema(LessonSpecSchema),
          },
        },
      },
      { signal },
    );
    const content = response.choices[0]?.message.content;
    if (!content) throw new Error('Provider returned no structured lesson');
    return JSON.parse(content) as unknown;
  }

  async generateText(messages: PromptMessage[], signal?: AbortSignal): Promise<string> {
    const response = await this.client.chat.completions.create(
      { model: this.model, messages },
      { signal },
    );
    return response.choices[0]?.message.content?.trim() || 'I could not produce an answer.';
  }

  async synthesize(text: string, voice: string, signal?: AbortSignal): Promise<TtsAudio> {
    const response = await this.client.audio.speech.create(
      { model: 'gpt-4o-mini-tts', voice: voice as 'alloy', input: text, response_format: 'mp3' },
      { signal },
    );
    return { bytes: new Uint8Array(await response.arrayBuffer()), contentType: 'audio/mpeg' };
  }
}
