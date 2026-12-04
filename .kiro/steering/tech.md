# Technology stack

- Monorepo: pnpm workspaces, Node.js 22+
- Web: React 19, TypeScript strict mode, Vite
- API: Express, Zod at every trust boundary, injectable OpenAI adapter
- Tests: Vitest, React Testing Library, Supertest
- Reading: browser Selection API and PDF.js
- Voice input: Web Speech API with typed fallback
- Voice output: server audio with SpeechSynthesis fallback
- Future renderers: React, SVG, Motion, JSXGraph, KaTeX

## Engineering rules

- Export shared request, capture, and lesson types from `@paper-clippy/contract`.
- Keep provider SDKs behind adapters. Tests and clean clones must work in deterministic mock mode.
- Never expose provider keys to browser code, logs, fixtures, or errors.
- Do not execute model-generated code or expressions.
- Prefer pure state transitions and dependency injection around browser and provider APIs.
