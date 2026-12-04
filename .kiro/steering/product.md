# Paper Clippy product

Paper Clippy turns difficult reading into a conversation and a visual lesson. A reader selects text on a page or in a PDF, asks a typed or spoken question, and receives one validated lesson that can power an interactive Explore view and a narrated Whiteboard view.

## Product rules

- Keep the experience voice-first but never voice-only. Typed input and visible transcripts are required.
- Use browser-native visualizations. Do not add video rendering, Manim, FFmpeg, render queues, or generated executable code.
- Show useful progress quickly and degrade to a text answer when lesson generation fails.
- Treat accessibility, interruption, reduced motion, and readable errors as core behavior.
- The normal generation path uses one model request. One repair request is allowed only after schema validation fails.
