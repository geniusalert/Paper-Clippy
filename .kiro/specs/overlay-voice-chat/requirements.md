# Overlay, voice, chat, and service requirements

## User stories

1. As a reader, I can select text on a page or PDF and see its source context in a floating overlay.
2. As a reader, I can ask by typing or push-to-talk, and I can interrupt narration at any time.
3. As a reader, I receive a streaming transcript and a validated lesson card with Explore and Whiteboard choices.
4. As a reader without a supported speech browser or provider key, I can still use every core flow through typed chat and deterministic mock lessons.

## Acceptance criteria

- The overlay is draggable, collapsible, keyboard operable, reduced-motion aware, and isolated from host-page styles.
- Capture includes selected text, URL, title, nearest heading, surrounding text, source kind, and PDF metadata when applicable.
- Interim speech is visible but only final speech is submitted. Starting recognition cancels narration.
- Narration serializes utterances, emits word/end/cancel events, and uses browser synthesis after server TTS is unavailable.
- `/api/lesson` validates against `@paper-clippy/contract`, repairs once, and returns a text fallback after a second failure.
- `/api/chat` grounds follow-ups in the current lesson and step. `/api/tts` validates and caches by text plus voice.
- No provider key or generated executable code reaches the browser.
