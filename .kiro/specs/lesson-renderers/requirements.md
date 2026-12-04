# Lesson renderer requirements

## User stories

1. As a learner, I can play a contract-valid lesson as an interactive Explore visualization.
2. As a learner, I can watch the same lesson drawn stroke by stroke on a small Whiteboard while narration stays synchronized.
3. As a learner, I can pause, seek, change speed, manipulate supported controls, and use a reduced-motion transcript path.

## Acceptance criteria

- Renderers consume public `@paper-clippy/contract` exports and all four frozen fixtures without a server.
- Unknown actions degrade to an annotation; malformed specs are rejected before rendering.
- Model evaluators are application-owned pure functions. No generated code or expression is executed.
- Whiteboard strokes retain declared order, deterministic sketch jitter, and erase behavior.
- Timeline state never moves backward outside an explicit seek and remains synchronized with NarrationBus events.
