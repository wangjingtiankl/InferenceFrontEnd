# 02 — Blueprint primitives library

**What to build:** A reusable blueprint vocabulary exists in isolation — shell, grid, corner markers, numbered rows, terminal cards, pricing rows, announcement pills — each handling its interactive states so pages can compose rather than reinvent.

**Blocked by:** 01 — Expand token system for Paper Blueprint

**Status:** ready-for-agent

- [ ] Six primitives render in isolation with default, hover, focus-visible, disabled, loading and respect `prefers-reduced-motion`
- [ ] Keyboard focus ring is visible and corner markers are `aria-hidden`
- [ ] Primitives compose inside a single outer shell with `gap-px` hairline grid showing correct `border-blueprint` without shadow
