# Overlay, voice, chat, and service design

The Vite app renders a testable app shell and can mount the same overlay into a Shadow Root. Pure reducers own chat and voice transitions. Browser APIs are wrapped behind injectable factories so Vitest can supply recognition, audio, speech synthesis, selections, clocks, and downloads.

The Express app exposes `/health`, `/api/lesson`, `/api/chat`, and `/api/tts`. Route schemas validate all inputs. `LessonGenerator` depends on an `LlmClient`; mock mode returns a fixture, while the OpenAI adapter requests JSON and never exposes its key. Lesson generation emits explicit SSE status events followed by a complete validated lesson. It does not parse unsafe partial JSON.

`NarrationBusImpl` first requests server audio. A 503 provider-unavailable response selects `SpeechSynthesis`. It queues work, cancels active media for barge-in, and settles each call once.

PDF.js renders pages and text layers. Selection mapping normalizes whitespace and adds page/document metadata to the shared `CaptureContext`.
