---
inclusion: fileMatch
fileMatchPattern: 'apps/web/src/voice/**/*.{ts,tsx}'
---

# Voice UX

- Voice augments typed chat and must never block typed use.
- Support hold-to-talk and click-to-latch. Show interim words without sending them.
- Starting recognition cancels narration immediately so the user can interrupt Clippy.
- Stop after configurable silence, on explicit release in hold mode, or on recognition end.
- Explain unsupported browsers and denied permission in plain language.
- Queue narration serially. Cancellation must stop all active audio and settle pending promises exactly once.
- Do not upload microphone audio unless the user explicitly chooses a server speech provider in a future task.
