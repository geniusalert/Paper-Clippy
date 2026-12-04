I'm a planning agent - I can read and analyze code but not modify it. I can help you plan the implementation instead. I can't write `plan.md` myself, but I can produce the complete document and hand it to the execution agent to write it to disk verbatim.

Since you didn't pick options, I'm proceeding with the three recommendations (web app first + extension shell, hybrid voice, Node backend with structured outputs). Let me ground the `.kiro/` artifacts in the real docs first.I can't write the file, but here is the complete `plan.md` content, ready to be written verbatim once you approve.

---

# Paper Clippy — Implementation Plan

## Problem Statement

Reading hard material (papers, textbooks, docs) is passive. Paper Clippy turns any selected passage into something you can **talk to** and **watch being explained**. A floating, voice-driven overlay captures what you highlighted, you ask about it out loud, and Clippy answers in two visual modes. No video rendering anywhere in the pipeline.

## Assumptions (from unanswered questions — flag now if wrong)

| Decision | Choice | Why |
|---|---|---|
| Host surface | Web app first (Vite + React + TS); thin MV3 extension shell as the final task | Avoids MV3 + mic-permission friction blocking two parallel agents; demo survives if the wrapper slips |
| Voice | Browser Web Speech API for STT (push-to-talk) + server TTS with `SpeechSynthesis` fallback | Cheap input; good narration quality, which is what sells whiteboard teaching |
| LLM | Node + Express backend, OpenAI structured outputs, Zod-validated | Keys stay server-side; matches the original stack decision |
| Removed | Video/MP4, Manim, FFmpeg, render queues, Docker workers | Per your instruction |

## Requirements

**Functional**
1. Floating Clippy overlay: animated SVG character, draggable, collapsible, keyboard shortcut toggle, never steals page scroll.
2. Capture highlighted text plus source context (URL, title, surrounding paragraph, PDF page). Diagram/image selection in a later task.
3. Chat panel with a full transcript, streaming replies, and push-to-talk voice input. Interrupting narration cancels speech immediately.
4. **Explore mode**: an animated, interactive visualization (SVG + Motion, JSXGraph for graphs, KaTeX for equations) with play/pause/seek/speed and live parameter sliders.
5. **Whiteboard mode**: a small canvas where Clippy *draws* the explanation stroke by stroke, in human order, narrated step by step, with a visible pen, sketchy line quality, and erase-and-continue when space runs out.
6. One LLM call produces one validated `LessonSpec` that drives *both* renderers. No AI-generated code is ever executed.
7. Works on an arbitrary web page and on PDFs via PDF.js.

**Non-functional**
- First visible step under ~4s after the user asks (stream step 1 while later steps generate).
- Reduced-motion and screen-reader paths; all narration available as text.
- Schema-invalid model output is repaired once, then degrades to a text answer rather than crashing.
- Secrets only in server env; `.env` in `.kiroignore`.

**Success criteria**: highlight → ask by voice → Clippy speaks while the whiteboard draws a correct 4-step derivation; switch to Explore, drag a slider, numbers and animation update live; all of it runs from a clean `git clone` plus two commands.

## Background / Research Findings

- Kiro surfaces (IDE, VS Code, CLI, Web, Mobile) are front ends to one agent harness, with shared `.kiro/` config — so a spec started in the IDE can be executed from the CLI, which is itself a point worth making in the write-up.
- Hooks are standalone JSON at `.kiro/hooks/<id>.json`, `version: "v1"`, PascalCase triggers (`PostFileSave`, `PreToolUse`, `PostToolUse`, `Stop`, task completion), with `matcher` regex or tool selector, and either `command` or `agent` actions. `Stop` hooks support `confirm` / `confirmCommand`.
- Custom agents are `.kiro/agents/<name>.json` with `tools`, `excludedTools`, `resources` (`file://`, `skill://`), `permissions.rules`, `prompt`, `model`. **Steering is not auto-included for custom agents — it must be listed in `resources`.** This matters for our two subagents.
- Specs produce `requirements.md` / `design.md` / `tasks.md`, and **"Run all tasks" builds a dependency graph and executes independent tasks concurrently in waves** — our two-workstream split is designed to exploit this.
- **Correctness (property-based testing) is a spec feature, IDE-only.** So PBT gets authored in the IDE against the contract and math modules.
- Powers follow the Agent Plugins spec: `plugin.json` + `skills/` + optional `mcp.json`, activated by keyword, which keeps context small versus loading every MCP tool upfront.

## Proposed Solution

### Data flow

```mermaid
flowchart TD
    A[Highlighted text / PDF selection] --> B[Overlay capture]
    V[Mic push-to-talk] -->|Web Speech STT| C[Chat orchestrator]
    B --> C
    C -->|POST /api/lesson| D[Express + LLM structured output]
    D --> E[Zod validation + one repair retry]
    E --> F[(LessonSpec JSON)]
    F --> G[Explore renderer: SVG + Motion + JSXGraph]
    F --> H[Whiteboard renderer: progressive strokes + pen]
    C <--> N[NarrationBus: TTS + step timing]
    N <--> G
    N <--> H
    G -.-> I[Model evaluators: validated math only]
    H -.-> I
```

### The contract (the single thing that lets two agents work in parallel)

`packages/contract` — Zod schemas, inferred TS types, and hand-written fixture lessons. Both workstreams import it; neither waits on the other.

```ts
LessonSpec = {
  id, concept, domain: 'physics'|'math'|'cs'|'bio'|'econ'|'general',
  summary, equations: [{ latex, label }],
  assumptions: string[],
  model: { kind: 'linear_motion'|'projectile'|'function_plot'|'algorithm_trace'
                |'graph_network'|'static_diagram',
           params: Record<string, number|string>,
           controls: [{ id, label, min, max, step, default, unit }] },
  steps: [{ id, title, narration,
            explore: { actions: ExploreAction[] },
            board: BoardScript }],
  checks?: [{ question, answer }]
}

ExploreAction = { kind: 'introduce_object'|'show_vector'|'derive_equation'
                      |'animate_motion'|'plot_function'|'highlight'|'annotate',
                  target, props, durationMs }

BoardScript = { viewBox: [number,number,number,number],
                strokes: [{ kind: 'path'|'line'|'arrow'|'circle'|'rect'|'text'
                                |'latex'|'axes'|'curve',
                            geom, style: { color, width, sketch: 0..1 },
                            drawMs, delayMs, erase?: boolean }] }
```

Two runtime interfaces, also in the contract, define the integration seam:

```ts
interface NarrationBus {            // owned by Workstream A
  speak(stepId: string, text: string): Promise<{ durationMs: number }>
  cancel(): void
  on(evt: 'word'|'end'|'cancel', cb): Unsubscribe
}
interface TimelineController {       // owned by Workstream B
  play(): void; pause(): void; seek(ms: number): void
  setSpeed(x: number): void
  onStepChange(cb: (stepId: string) => void): Unsubscribe
  totalMs: number
}
```

Whiteboard "human" feel: each stroke is an SVG path revealed by animating `stroke-dashoffset`, with a deterministic seeded jitter applied to control points for a sketched look, a pen glyph tweened along the path, and the step advancing on the `NarrationBus` `end` event (falling back to `drawMs` when TTS is unavailable).

### Repository layout

```
paper-clippy/
├─ .kiro/
│  ├─ specs/{overlay-voice-chat,lesson-renderers,extension-shell,bugfix-*}/
│  ├─ steering/{product.md,tech.md,structure.md,lesson-contract.md,
│  │            motion-a11y.md,voice-ux.md}
│  ├─ hooks/{lint-on-save.json,contract-guard.json,fixture-validate.json,
│  │         test-on-task-complete.json,dev-log.json}
│  ├─ agents/{clippy-shell.json,clippy-renderer.json,kiro-scribe.json}
│  ├─ powers/paper-clippy-power/{plugin.json,skills/lesson-authoring/SKILL.md}
│  └─ settings/mcp.json
├─ apps/web/            # overlay React app (Workstream A)
├─ apps/extension/      # MV3 shell (Workstream A, last)
├─ server/              # Express + LLM + TTS (Workstream A)
├─ packages/contract/   # Zod schemas, types, fixtures (Phase 0, shared)
├─ packages/renderers/  # primitives, timeline, explore, whiteboard (Workstream B)
├─ docs/{KIRO.md,DEMO.md,ARCHITECTURE.md}
├─ LICENSE  (MIT)
└─ README.md
```

### Kiro usage strategy (judging criteria, built into the plan rather than retrofitted)

- **Specs**: three feature specs mirroring the workstreams plus at least one bugfix spec from a real defect. Run tasks with "run all" so independent tasks execute in concurrent waves.
- **Custom agents**: `clippy-shell` and `clippy-renderer` *are* the two subagents, each with narrowed `tools`, scoped `permissions.rules`, and explicit `resources` listing its steering (since custom agents don't inherit steering). `kiro-scribe` is a docs-only agent with no write access outside `docs/`.
- **Hooks**: lint/typecheck on `PostFileSave` for `.ts/.tsx`; `PostFileSave` on `packages/contract/**` revalidating every fixture so a schema edit can't silently break the other workstream; `PreToolUse` guard denying writes to `.env`, `LICENSE`, and the contract without review; tests on task completion; a `Stop` hook with `confirm` appending a dated entry to `docs/dev-log.md` — which becomes the evidence trail for the write-up.
- **Steering**: foundation trio plus `lesson-contract.md` on `fileMatch` for schema/renderer paths. The highest-leverage trick: putting the contract in steering so both agents generate renderer code against the same field names without being told each time.
- **MCP** (`.kiro/settings/mcp.json`): Playwright MCP to drive the real overlay, screenshot whiteboard frames mid-animation, and let the agent *see* whether the drawing looks hand-made — visual verification that unit tests cannot give. Plus a docs-fetch server and GitHub MCP for issues/PRs.
- **Powers**: install a deploy power (Netlify or Vercel) for hosting; author one local power, `paper-clippy-power`, bundling a `lesson-authoring` skill so any agent that hears "lesson spec" or "whiteboard" loads the authoring rules on demand.
- **PBT (IDE Correctness)**: properties over the timeline engine and model evaluators (details in Task 13).
- **Surfaces**: IDE for specs/PBT, CLI for headless task waves and hook runs, Web for a sandboxed session; the write-up compares them.

## Task Breakdown

Phase 0 is a prerequisite for both workstreams. After it, **Workstream A (Tasks 3–10)** and **Workstream B (Tasks 11–17)** are independent and belong to two separate subagents. Phase C (Tasks 18–21) is joint.

### Phase 0 — Shared foundation (do first, single agent)

- [ ] **Task 1: Scaffold the monorepo and the Kiro control plane.**
  Objective: a clean `pnpm` workspace that any agent can enter safely. Guidance: `apps/web` (Vite + React + TS), `server`, `packages/contract`, `packages/renderers`; shared ESLint/Prettier/tsconfig base; Vitest; MIT `LICENSE` committed at the root so GitHub detects it; `.gitignore` that **does not** list `.kiro`; `.kiroignore` covering `.env*`; write the six steering files, the three custom agents, and the five hooks. Tests: `pnpm -r typecheck && pnpm -r test` passes on an empty suite; a deliberate lint error proves the `PostFileSave` hook fires.
  **Demo**: `pnpm dev` serves a blank overlay page; editing a `.ts` file visibly triggers the lint hook; `.kiro/` is populated and tracked by git.

- [ ] **Task 2: Author `packages/contract` — schemas, types, fixtures.**
  Objective: freeze the seam between the two workstreams. Guidance: Zod schemas for `LessonSpec`, `ExploreAction`, `BoardScript`, `ModelKind`, plus the `NarrationBus` and `TimelineController` interfaces; `parseLessonSpec()` returning a discriminated result; four hand-written fixtures (Newton's second law, derivative as a slope, binary search trace, neural-net forward pass) each with real `BoardScript` strokes. Tests: every fixture validates; malformed samples fail with readable paths. Mirror the schema into `.kiro/steering/lesson-contract.md`.
  **Demo**: `pnpm --filter contract test` validates all fixtures; a renderer can be built against fixtures with no backend running.

### Workstream A — Overlay, Voice, Chat, Backend (agent: `clippy-shell`)

- [ ] **Task 3: Floating overlay shell with the Clippy character.**
  Animated SVG Clippy (idle blink, listening, thinking, talking states), draggable and collapsible panel, shadow-DOM-scoped styles so host-page CSS can't leak in, `Alt+C` toggle, focus trap, `prefers-reduced-motion` honored. Tests: RTL coverage for toggle/drag/keyboard; snapshot of each character state.
  **Demo**: Clippy floats over a sample article, drags, collapses, and changes expression on click.

- [ ] **Task 4: Selection capture service.**
  Capture `window.getSelection()` with the surrounding paragraph, heading, page title, and URL into a `CaptureContext`; show a small "Explain this" affordance near the selection; debounce and ignore selections inside the overlay. Tests: unit tests over synthetic DOM ranges, including cross-element and empty selections.
  **Demo**: highlighting a sentence pops the affordance and the captured context is visible in a debug tray.

- [ ] **Task 5: Chat panel with streaming transcript.**
  Message model (`user`/`clippy`/`system`/`lesson-card`), token streaming, error and retry states, mode buttons that switch between Explore and Whiteboard for the same lesson, transcript export. Tests: reducer tests for streaming, interruption, and failed sends.
  **Demo**: typed questions stream back a mocked reply; a lesson card renders with both mode buttons.

- [ ] **Task 6: Voice input — push-to-talk STT.**
  `useSpeechRecognition` over the Web Speech API: hold-to-talk and click-to-latch, interim transcript display, mic-permission and unsupported-browser fallbacks, auto-stop on silence, and a visible recording indicator. Tests: an injectable recognition mock drives the full state machine.
  **Demo**: hold the mic button, speak, see interim text firm up into a sent message.

- [ ] **Task 7: `NarrationBus` — TTS output and step timing.**
  Implement the contract interface: server TTS endpoint with audio-element playback, `SpeechSynthesis` fallback, word-boundary events where available, `cancel()` on user interruption (barge-in), and a queue that guarantees one utterance at a time. Tests: fake timers verify `end` fires once per utterance and `cancel()` resolves pending promises.
  **Demo**: Clippy speaks a fixture narration; pressing the mic mid-sentence stops it instantly.

- [ ] **Task 8: Backend — `/api/lesson` with structured output and validated repair.**
  Express + TypeScript; prompt builder turning `CaptureContext` + question into a structured-output request; Zod validation, one targeted repair retry on failure, then a text-only fallback; SSE streaming so step 1 reaches the client before later steps finish; rate limiting, request size caps, server-only keys. Tests: contract tests against recorded fixtures; an invalid-then-repaired path; a both-attempts-fail path.
  **Demo**: `curl` a highlighted paragraph and receive a valid `LessonSpec`; an induced bad response still returns a usable answer.

- [ ] **Task 9: `/api/chat` and `/api/tts`.**
  Follow-up turns carrying lesson context so "why did you divide by mass?" resolves against the current step; TTS proxy with voice selection and caching by text hash. Tests: conversation-context assembly; TTS cache hit/miss.
  **Demo**: a spoken follow-up gets an answer that references the step on screen.

- [ ] **Task 10: PDF reading mode.**
  PDF.js viewer route with text-layer selection feeding the same `CaptureContext` (plus page number), and image-region selection producing a cropped data URL for the multimodal path. Tests: selection mapping on a fixture PDF.
  **Demo**: open a PDF, highlight across a line break, and get a lesson from it.

### Workstream B — Lesson Renderers (agent: `clippy-renderer`)

- [ ] **Task 11: Standalone renderer harness.**
  Objective: let Workstream B develop with zero dependency on A. A dev route that loads any contract fixture from a dropdown with mock narration (timed promises implementing `NarrationBus`), plus a `TimelineController` debug bar. Tests: harness renders each fixture without throwing.
  **Demo**: pick "Newton's second law" from a dropdown and scrub a timeline — no backend, no mic.

- [ ] **Task 12: Visual primitive library.**
  Shapes, vectors/arrows with labels, coordinate axes, function curves, nodes-and-edges, particles, text annotations, and KaTeX equation blocks — each a pure, prop-driven SVG React component with a deterministic seeded sketch-jitter option shared with the whiteboard. Tests: snapshot plus bounding-box assertions that jitter never escapes the declared box.
  **Demo**: a primitives gallery page showing every element in clean and sketched styles.

- [ ] **Task 13: Timeline engine (+ property-based tests).**
  Step-based clock with `play`/`pause`/`seek`/`setSpeed`, driven by `requestAnimationFrame`, able to await `NarrationBus.end` or fall back to declared durations. **PBT properties** (authored via IDE Correctness, `fast-check`): `seek(t)` then read-back is within one frame for all `t` in `[0, totalMs]`; `pause(); play()` never moves the clock backwards; sum of step durations equals `totalMs` for every generated spec; any schema-valid `LessonSpec` mounts both renderers without throwing; stroke `delayMs + drawMs` never exceeds its step duration. Unit tests cover speed changes mid-step and seeking past the end.
  **Demo**: scrub, pause, and 2× a fixture lesson with the step indicator staying consistent.

- [ ] **Task 14: Explore renderer — action interpreter.**
  Map `ExploreAction[]` to primitives with Motion transitions; enter/exit per step; JSXGraph for `function_plot` and `graph_network`; KaTeX for `derive_equation` with term-by-term highlighting. Tests: each action kind produces the expected primitives; unknown kinds degrade to an annotation instead of crashing.
  **Demo**: the Newton lesson plays as a four-step animation ending in moving motion.

- [ ] **Task 15: Validated model evaluators and interactive controls.**
  Pure functions per `ModelKind` (`linear_motion`, `projectile`, `function_plot`, `algorithm_trace`, `graph_network`) — no AI-generated code executed, ever — wired to sliders generated from `model.controls`, with live equation and readout updates. PBT: acceleration equals `F/m` across generated inputs; projectile range symmetric about 45°; `algorithm_trace` terminates and its step count stays within the theoretical bound; all outputs finite for in-range control values. Tests: closed-form comparisons.
  **Demo**: drag the mass slider from 5 kg to 1 kg and watch the block accelerate harder with `a = 20 m/s²` updating in place.

- [ ] **Task 16: Whiteboard renderer — progressive stroke drawing.**
  The centerpiece. Interpret `BoardScript` in order: reveal each path by animating `stroke-dashoffset` over `drawMs`, tween a pen glyph along the path so strokes appear under a moving nib, apply seeded jitter and slight width variation for marker feel, render `latex` strokes as a timed fade keyed to narration (handwriting LaTeX is out of scope), and support `erase` with a wipe transition. Small-canvas layout manager: auto-fit `viewBox`, and when a step would overflow, wipe the oldest region rather than shrinking text. Tests: stroke order is preserved under seeking; jitter is deterministic for a fixed seed; total draw time matches the step budget.
  **Demo**: Clippy draws the `F = ma` derivation stroke by stroke in a 400×300 canvas, erases, and starts the next step — reading like a person at a board.

- [ ] **Task 17: Narration-synced stepping and accessibility.**
  Bind both renderers to `NarrationBus` so steps advance on speech end rather than fixed timers, highlight the sentence being spoken, pause drawing when speech pauses; `prefers-reduced-motion` renders final frames with a text transcript; keyboard step navigation and ARIA live regions for the current step. Tests: mock narration proves drawing waits for slow speech; reduced-motion path asserted.
  **Demo**: with the volume up, the pen moves while Clippy talks and stops when Clippy stops.

### Phase C — Integration, extension, submission (joint)

- [ ] **Task 18: Wire the real pipeline end to end.**
  Replace mocks: capture → `/api/lesson` (streaming) → renderers; mode switching preserves the current step; loading skeleton draws an "I'm thinking" doodle; voice follow-ups retarget the on-screen step. Tests: a Playwright flow (driven through Playwright MCP) from highlight to first stroke, with screenshot assertions on whiteboard frames.
  **Demo**: the full intended experience on a real Wikipedia page, voice in and voice out.

- [ ] **Task 19: MV3 extension shell.**
  `apps/extension`: Manifest V3, a content script injecting the overlay in a shadow root, the mic hosted in an extension-page iframe to keep permissions sane, a service worker proxying backend calls, and an options page for the backend URL. Tests: loaded-unpacked smoke check on three sites plus a PDF.
  **Demo**: install unpacked, highlight text on any site, and Clippy appears in place.

- [ ] **Task 20: One bugfix spec, run as a spec.**
  Take a genuine defect found in Task 18 or 19 (likely barge-in leaving a stroke half-drawn, or a cross-element selection dropping context) and drive it through a Kiro bugfix spec: `bugfix.md` with current/expected/unchanged behavior, a failing regression test, then the fix.
  **Demo**: the regression test fails on the old commit and passes on the new one.

- [ ] **Task 21: README, demo script, and `docs/KIRO.md` write-up.**
  README with clone-to-running setup, env template, architecture diagram, and a GIF of each mode; `docs/DEMO.md` as a timed script for the recording; `docs/KIRO.md` written from `docs/dev-log.md` evidence, covering: surfaces compared (IDE specs and PBT, CLI headless waves, Web sandbox), the two custom agents and the measured effect of splitting work, each hook with the workflow it automated, spec-driven versus vibe coding on the same feature (the contract-first renderer versus an unspecced early prototype), the steering strategy — contract-in-steering being the single biggest lever — MCP with Playwright MCP enabling visual animation verification, the authored local power and skill, and the PBT properties plus the bugs they caught that unit tests missed. Verify `.kiro/` is committed and the MIT license shows in the GitHub About panel.
  **Demo**: a judge clones the repo, follows the README, and reaches a working overlay; `docs/KIRO.md` answers every rubric bullet with file paths as evidence.

## Workstream split summary

| | Workstream A — `clippy-shell` | Workstream B — `clippy-renderer` |
|---|---|---|
| Owns | `apps/web/src/overlay`, `apps/web/src/chat`, `apps/web/src/voice`, `server/`, `apps/extension` | `packages/renderers/**`, the harness route |
| Tasks | 3–10 | 11–17 |
| Implements | `NarrationBus`, `CaptureContext` | `TimelineController`, both renderers |
| Never edits | `packages/renderers/**` | `server/**`, `apps/web/src/voice/**` |
| Shared, frozen after Task 2 | `packages/contract` — changes require a contract-guard hook review | ← same |

Both read `.kiro/steering/lesson-contract.md`; both must list it in their agent `resources`, since custom agents don't inherit steering.

## Risks

| Risk | Mitigation |
|---|---|
| Whiteboard drawing looks machine-generated | Seeded jitter, variable stroke width, pen glyph, deliberate human stroke ordering in `BoardScript`; visually verified via Playwright MCP screenshots |
| LLM returns unrenderable `BoardScript` | Zod validation, one repair retry, text fallback; unknown action kinds degrade to annotations |
| Web Speech API is Chrome-only | Push-to-talk with a typed-input fallback; the extension ships Chrome-first anyway |
| TTS latency stalls drawing | Prefetch step N+1 audio while step N draws; timed fallback if audio isn't ready |
| Contract churn blocks both agents | Freeze after Task 2; `PreToolUse` guard forces explicit review |

---

Does this plan look good, or would you like me to adjust anything? In particular, confirm or override the four assumptions in the table at the top — if you'd rather go extension-first, or want full server STT, I'll rework the affected tasks before the execution agent writes `plan.md`.