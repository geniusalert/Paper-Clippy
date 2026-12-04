---
inclusion: fileMatch
fileMatchPattern: '{packages/contract,packages/renderers,server,apps/web}/**/*.{ts,tsx}'
---

# Frozen lesson contract

`@paper-clippy/contract` is the only source of truth for lesson, capture, narration, and timeline types. After Task 2, change it only to fix compilation or an agreed contract defect.

A `LessonSpec` contains an id, concept, domain, summary, equations, assumptions, a supported model with controls, ordered steps, and optional checks. Every step has narration, Explore actions, and a Whiteboard `BoardScript`. Explore action kinds and board stroke kinds are closed enums. Unknown or malformed model output must fail Zod validation, not pass through.

`CaptureContext` represents web and PDF selections with selected text, URL, title, optional heading, surrounding text, source kind, optional page number and document title, and optional image data URL.

## Ownership seam

- Agent 1 implements `NarrationBus` and produces validated `LessonSpec` values.
- Agent 2 implements `TimelineController` and consumes fixtures without requiring the server.
- Both import public exports. Neither duplicates schemas or executes arbitrary generated code.
- Every fixture must validate and contain real Explore actions plus ordered Whiteboard strokes.
