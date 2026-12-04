---
name: lesson-authoring
description: Create and review safe Paper Clippy LessonSpec fixtures, Explore actions, and human-ordered Whiteboard BoardScripts.
---

# Paper Clippy lesson authoring

1. Read `packages/contract/src/schema.ts` and use only declared enum values.
2. Start from the learning objective and make each narration sentence correspond to a visible action.
3. Keep a lesson to 3–6 steps. Introduce objects before relationships, and derive before animating results.
4. In BoardScript, order strokes as a teacher would draw them. Add labels after their shapes and equations after the quantities are visible.
5. Use supported model kinds and finite in-range control defaults. Never include executable JavaScript, URLs, HTML, or provider instructions in props or geometry.
6. Validate every authored fixture with the contract test command before returning it.
