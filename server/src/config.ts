import { z } from 'zod';

const EnvironmentSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().max(65_535).default(8_787),
  OPENAI_API_KEY: z.string().min(1).optional(),
  OPENAI_MODEL: z.string().min(1).default('gpt-4.1-mini'),
  TTS_PROVIDER: z.enum(['openai', 'browser']).default('browser'),
  TTS_VOICE: z.string().min(1).default('alloy'),
});

export type ServerConfig = z.infer<typeof EnvironmentSchema> & { mockMode: boolean };

export function loadConfig(environment: NodeJS.ProcessEnv = process.env): ServerConfig {
  const parsed = EnvironmentSchema.parse(environment);
  return { ...parsed, mockMode: !parsed.OPENAI_API_KEY };
}
