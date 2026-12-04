import { newtonLesson, type ChatRequest, type LessonRequest } from '@paper-clippy/contract';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from './app.js';
import type { LlmClient, PromptMessage, TtsProvider } from './providers/provider-types.js';
import { buildChatPrompt } from './services/chat-service.js';

const context = {
  selectedText: 'F = ma',
  sourceKind: 'page' as const,
  url: 'https://example.test/physics',
  pageTitle: 'Physics',
  heading: 'Newton’s second law',
  surroundingText: 'Net force equals mass multiplied by acceleration.',
};
const lessonRequest: LessonRequest = { context, question: 'Explain this', stream: false };

class SequenceLlm implements LlmClient {
  readonly jsonCalls: PromptMessage[][] = [];
  constructor(
    private readonly values: unknown[],
    private readonly text = 'Grounded answer',
  ) {}
  async generateJson(messages: PromptMessage[]) {
    this.jsonCalls.push(messages);
    return this.values.shift();
  }
  async generateText() {
    return this.text;
  }
}

const testConfig = {
  NODE_ENV: 'test' as const,
  PORT: 8787,
  OPENAI_MODEL: 'test-model',
  TTS_PROVIDER: 'browser' as const,
  TTS_VOICE: 'alloy',
  mockMode: true,
};

describe('Paper Clippy API', () => {
  it('runs in deterministic mock mode without provider keys', async () => {
    const app = createApp({ config: testConfig });
    await request(app).get('/health').expect(200, { ok: true, mode: 'mock' });
    const response = await request(app).post('/api/lesson').send(lessonRequest).expect(200);
    expect(response.body).toMatchObject({ kind: 'lesson', lesson: { id: 'newton-second-law' } });
  });

  it('repairs one invalid lesson then returns the valid result', async () => {
    const llm = new SequenceLlm([{ concept: '' }, newtonLesson]);
    const response = await request(createApp({ config: testConfig, llm }))
      .post('/api/lesson')
      .send(lessonRequest)
      .expect(200);
    expect(response.body).toMatchObject({ kind: 'lesson', repaired: true });
    expect(llm.jsonCalls).toHaveLength(2);
    expect(llm.jsonCalls[1]?.at(-1)?.content).toContain('concept');
  });

  it('returns a safe text fallback after two invalid objects', async () => {
    const llm = new SequenceLlm([{ bad: true }, { still: 'bad' }]);
    const response = await request(createApp({ config: testConfig, llm }))
      .post('/api/lesson')
      .send(lessonRequest)
      .expect(200);
    expect(response.body).toEqual(
      expect.objectContaining({ kind: 'text-fallback', reason: 'validation_failed' }),
    );
  });

  it('streams explicit status and a complete validated lesson over SSE', async () => {
    const response = await request(createApp({ config: testConfig }))
      .post('/api/lesson')
      .set('accept', 'text/event-stream')
      .send({ ...lessonRequest, stream: true })
      .expect(200);
    expect(response.headers['content-type']).toContain('text/event-stream');
    expect(response.text).toContain('event: status');
    expect(response.text).toContain('event: lesson');
    expect(response.text).toContain('newton-second-law');
  });

  it('rejects malformed and oversized requests', async () => {
    const app = createApp({ config: testConfig });
    await request(app).post('/api/lesson').send({ question: '' }).expect(400);
    const response = await request(app)
      .post('/api/lesson')
      .send({ padding: 'x'.repeat(3_200_000) })
      .expect(413);
    expect(response.body.error.code).toBe('PAYLOAD_TOO_LARGE');
  });

  it('rate limits API routes', async () => {
    const app = createApp({ config: testConfig, rateLimitMax: 1 });
    await request(app).post('/api/lesson').send(lessonRequest).expect(200);
    await request(app).post('/api/lesson').send(lessonRequest).expect(429);
  });

  it('grounds chat in the current lesson step', async () => {
    const body: ChatRequest = {
      context,
      question: 'Why divide by mass?',
      lesson: newtonLesson,
      currentStepId: 'newton-derive',
      history: [],
    };
    expect(buildChatPrompt(body)[0]?.content).toContain('Divide both sides by mass');
    const response = await request(createApp({ config: testConfig }))
      .post('/api/chat')
      .send(body)
      .expect(200);
    expect(response.body.answer).toContain('Why divide by mass?');
  });

  it('returns an explicit browser fallback when TTS is unavailable', async () => {
    const response = await request(createApp({ config: testConfig, ttsProvider: null }))
      .post('/api/tts')
      .send({ text: 'Hello', voice: 'alloy' })
      .expect(503);
    expect(response.body.fallback).toBe('browser-speech-synthesis');
  });

  it('caches TTS by text and voice', async () => {
    const provider: TtsProvider = {
      synthesize: vi.fn(async () => ({
        bytes: new Uint8Array([1, 2, 3]),
        contentType: 'audio/mpeg' as const,
      })),
    };
    const app = createApp({ config: testConfig, ttsProvider: provider });
    await request(app)
      .post('/api/tts')
      .send({ text: 'Hello', voice: 'alloy' })
      .expect('x-paper-clippy-cache', 'MISS')
      .expect(200);
    await request(app)
      .post('/api/tts')
      .send({ text: 'Hello', voice: 'alloy' })
      .expect('x-paper-clippy-cache', 'HIT')
      .expect(200);
    expect(provider.synthesize).toHaveBeenCalledOnce();
  });

  it('never exposes provider errors or secrets', async () => {
    const llm: LlmClient = {
      generateJson: vi.fn(async () => newtonLesson),
      generateText: vi.fn(async () => {
        throw new Error('OPENAI_API_KEY=super-secret');
      }),
    };
    const response = await request(createApp({ config: testConfig, llm }))
      .post('/api/chat')
      .send({ context, question: 'Follow up', history: [] })
      .expect(500);
    expect(JSON.stringify(response.body)).not.toContain('super-secret');
    expect(response.body.error.code).toBe('INTERNAL_ERROR');
  });
});
