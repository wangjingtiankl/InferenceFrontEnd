# 01 — Expand token system for Paper Blueprint

**What to build:** Paper Blueprint tokens exist alongside Paper×Clay×Sage so every later slice can render hairline grids on white without breaking `check:tokens`. Engineer sees no visual change yet, but the system is ready.

**Blocked by:** None — can start immediately

**Status:** done

- [x] `check:tokens` passes — no bare `rounded`, no raw `oklch(` in JSX, no Tailwind default colors
- [x] New semantic vars available on `:root` and `.dark` (surface-blueprint, surface-terminal, border-blueprint, venom 0.55, goat 0.48) and are consumable via Tailwind `bg-*`/`border-*`
- [x] `pnpm typecheck && pnpm build` green with no app route visual diff
