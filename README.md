# Paper Clippy

Paper Clippy is a voice-first reading overlay that turns selected text into a structured, narrated lesson. This Agent 1 implementation includes the overlay, selection capture, chat, speech input, narration, PDF reading mode, and a safe lesson API. Explore and Whiteboard renderers are intentionally reserved for Agent 2.

## Requirements

- Node.js 22+
- pnpm 11+
- Chrome for Web Speech API support

## Run locally

```powershell
pnpm install
pnpm dev
```

The web app runs at `http://localhost:5173` and the API at `http://localhost:8787`. No API key is required: the server uses deterministic fixtures in mock mode. Copy `.env.example` to `.env` and add `OPENAI_API_KEY` to use live structured generation.

## Validate

```powershell
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

## Repository boundaries

- `packages/contract`: frozen shared lesson and capture contract.
- `apps/web`, `server`: Agent 1 ownership.
- `packages/renderers`: Agent 2 ownership; scaffold only in this pass.
- `.kiro`: tracked specs, steering, hooks, agents, MCP, and the local Paper Clippy power.

The project is licensed under the [MIT License](LICENSE).
