---
inclusion: fileMatch
fileMatchPattern: 'apps/web/src/**/*.{ts,tsx}'
---

# Motion and accessibility

- Respect `prefers-reduced-motion`; render stable end states instead of decorative animation.
- Every icon button needs an accessible name, keyboard activation, visible focus, and at least a 40px target.
- Keep narration available as text. Announce current status through a polite live region.
- Never trap page scrolling or focus when the overlay is collapsed.
- When the panel opens, focus its first meaningful control; when it closes, restore the previous focus where possible.
- Avoid color-only state. Listening, thinking, talking, errors, and selected modes need text or icon cues.
