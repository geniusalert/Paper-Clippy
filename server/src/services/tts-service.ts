import { createHash } from 'node:crypto';
import type { TtsAudio, TtsProvider } from '../providers/provider-types.js';

interface CacheEntry extends TtsAudio {
  createdAt: number;
}

export class TtsService {
  private readonly cache = new Map<string, CacheEntry>();

  constructor(
    private readonly provider: TtsProvider | null,
    private readonly maxEntries = 32,
  ) {}

  async synthesize(text: string, voice: string, signal?: AbortSignal) {
    if (!this.provider) return { available: false as const };
    const key = createHash('sha256').update(`${voice}\0${text}`).digest('hex');
    const cached = this.cache.get(key);
    if (cached) {
      this.cache.delete(key);
      this.cache.set(key, cached);
      return { available: true as const, audio: cached, cache: 'HIT' as const };
    }
    const audio = await this.provider.synthesize(text, voice, signal);
    this.cache.set(key, { ...audio, createdAt: Date.now() });
    while (this.cache.size > this.maxEntries) {
      const oldest = this.cache.keys().next().value as string | undefined;
      if (!oldest) break;
      this.cache.delete(oldest);
    }
    return { available: true as const, audio, cache: 'MISS' as const };
  }
}
