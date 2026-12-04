import cors from 'cors';
import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import { rateLimit } from 'express-rate-limit';
import {
  ChatRequestSchema,
  LessonRequestSchema,
  TtsRequestSchema,
  type ChatRequest,
  type LessonRequest,
  type TtsRequest,
} from '@paper-clippy/contract';
import { loadConfig, type ServerConfig } from './config.js';
import { MockLlmClient } from './providers/mock-provider.js';
import { OpenAiProvider } from './providers/openai-provider.js';
import type { LlmClient, TtsProvider } from './providers/provider-types.js';
import { ChatService } from './services/chat-service.js';
import { LessonService } from './services/lesson-service.js';
import { TtsService } from './services/tts-service.js';

interface AppDependencies {
  config?: ServerConfig;
  llm?: LlmClient;
  ttsProvider?: TtsProvider | null;
  rateLimitMax?: number;
}

function parseBody<T>(
  schema: {
    safeParse(
      value: unknown,
    ): { success: true; data: T } | { success: false; error: { issues: unknown[] } };
  },
  body: unknown,
  response: Response,
): T | null {
  const result = schema.safeParse(body);
  if (result.success) return result.data;
  response.status(400).json({
    error: {
      code: 'INVALID_REQUEST',
      message: 'Request validation failed.',
      issues: result.error.issues,
    },
  });
  return null;
}

function sendSse(response: Response, event: string, data: unknown) {
  response.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

export function createApp(dependencies: AppDependencies = {}): Express {
  const config = dependencies.config ?? loadConfig();
  const provider = config.OPENAI_API_KEY
    ? new OpenAiProvider(config.OPENAI_API_KEY, config.OPENAI_MODEL)
    : null;
  const llm = dependencies.llm ?? provider ?? new MockLlmClient();
  const ttsProvider =
    dependencies.ttsProvider === undefined
      ? config.TTS_PROVIDER === 'openai'
        ? provider
        : null
      : dependencies.ttsProvider;
  const lessons = new LessonService(llm);
  const chat = new ChatService(llm);
  const tts = new TtsService(ttsProvider);
  const app = express();

  app.disable('x-powered-by');
  app.use(cors({ origin: true, credentials: false }));
  app.use(express.json({ limit: '3mb' }));
  app.use(
    '/api',
    rateLimit({
      windowMs: 60_000,
      limit: dependencies.rateLimitMax ?? 60,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
    }),
  );

  app.get('/health', (_request, response) => {
    response.json({ ok: true, mode: config.mockMode ? 'mock' : 'provider' });
  });

  app.post('/api/lesson', async (request: Request, response: Response, next: NextFunction) => {
    const input = parseBody<LessonRequest>(LessonRequestSchema, request.body, response);
    if (!input) return;
    const abort = new AbortController();
    request.once('aborted', () => abort.abort());
    const wantsEvents =
      input.stream || request.get('accept')?.includes('text/event-stream') === true;
    try {
      if (wantsEvents) {
        response.status(200);
        response.set({
          'content-type': 'text/event-stream; charset=utf-8',
          'cache-control': 'no-cache, no-transform',
          connection: 'keep-alive',
        });
        response.flushHeaders();
        sendSse(response, 'status', { stage: 'accepted' });
        sendSse(response, 'status', { stage: 'generating' });
        const result = await lessons.generate(input, abort.signal);
        if (!response.writableEnded) {
          sendSse(response, result.kind === 'lesson' ? 'lesson' : 'fallback', result);
          response.end();
        }
        return;
      }
      response.json(await lessons.generate(input, abort.signal));
    } catch (error) {
      if (abort.signal.aborted) return;
      next(error);
    }
  });

  app.post('/api/chat', async (request, response, next) => {
    const input = parseBody<ChatRequest>(ChatRequestSchema, request.body, response);
    if (!input) return;
    const abort = new AbortController();
    request.once('aborted', () => abort.abort());
    try {
      response.json({ answer: await chat.answer(input, abort.signal) });
    } catch (error) {
      if (abort.signal.aborted) return;
      next(error);
    }
  });

  app.post('/api/tts', async (request, response, next) => {
    const input = parseBody<TtsRequest>(TtsRequestSchema, request.body, response);
    if (!input) return;
    const abort = new AbortController();
    request.once('aborted', () => abort.abort());
    try {
      const result = await tts.synthesize(input.text, input.voice, abort.signal);
      if (!result.available) {
        response.status(503).json({ available: false, fallback: 'browser-speech-synthesis' });
        return;
      }
      response.set({
        'content-type': result.audio.contentType,
        'cache-control': 'private, max-age=3600',
        'x-paper-clippy-cache': result.cache,
      });
      response.send(Buffer.from(result.audio.bytes));
    } catch (error) {
      if (abort.signal.aborted) return;
      next(error);
    }
  });

  app.use((error: unknown, _request: Request, response: Response, _next: NextFunction) => {
    const status =
      typeof error === 'object' && error !== null && 'status' in error ? Number(error.status) : 500;
    response.status(status === 413 ? 413 : status >= 400 && status < 500 ? 400 : 500).json({
      error: {
        code:
          status === 413
            ? 'PAYLOAD_TOO_LARGE'
            : status >= 400 && status < 500
              ? 'INVALID_JSON'
              : 'INTERNAL_ERROR',
        message:
          status === 413
            ? 'Request body is too large.'
            : status >= 400 && status < 500
              ? 'Request body is not valid JSON.'
              : 'The service could not complete the request.',
      },
    });
  });

  return app;
}
