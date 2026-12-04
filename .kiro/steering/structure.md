# Repository structure and ownership

- `apps/web`: Agent 1 React shell, chat, selection, voice, PDF UI.
- `server`: Agent 1 API and provider adapters.
- `packages/contract`: shared frozen Zod schemas, interfaces, and fixtures.
- `packages/renderers`: Agent 2 only. Agent 1 may provide the empty workspace scaffold but no implementation.
- `apps/extension`: scaffold until the joint extension task.
- `.kiro`: tracked project automation and development context. Never ignore it.
- `docs`: architecture, evidence, demo, and judging material.

Use feature directories and explicit public entry points. Keep tests next to the behavior they cover. Use kebab-case filenames except React components, which use PascalCase. Do not reach into another package's private source paths.
