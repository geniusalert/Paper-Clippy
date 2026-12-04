# Lesson renderer design

Agent 2 owns `packages/renderers`. A standalone harness imports contract fixtures and a mock NarrationBus. Pure SVG primitives feed two interpreters: Explore maps `ExploreAction` values to animated elements; Whiteboard maps ordered strokes to progressive path drawing and a pen cursor. A requestAnimationFrame timeline implements `TimelineController` and observes narration end/cancel events.

Model evaluators are a closed registry keyed by `model.kind`. Property-based tests cover timeline bounds, valid-spec mounting, finite evaluator results, and deterministic stroke timing. This spec is intentionally independent of the Agent 1 backend.
