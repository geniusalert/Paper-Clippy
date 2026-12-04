export interface PromptMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface LlmClient {
  generateJson(messages: PromptMessage[], signal?: AbortSignal): Promise<unknown>;
  generateText(messages: PromptMessage[], signal?: AbortSignal): Promise<string>;
}

export interface TtsAudio {
  bytes: Uint8Array;
  contentType: 'audio/mpeg' | 'audio/wav' | 'audio/ogg';
}

export interface TtsProvider {
  synthesize(text: string, voice: string, signal?: AbortSignal): Promise<TtsAudio>;
}
