# 04 — App shell migration

**What to build:** Every authenticated page inherits the blueprint chrome. Header, left rail, and mobile bar use pill nav and hairline shells so navigation feels like one continuous instrument.

**Blocked by:** 02 — Blueprint primitives library

**Status:** ready-for-agent

- [ ] Header, left rail, and mobile bottom bar use pill nav with hover `bg-ink/[0.06]` and active `bg-ink text-white` (indigo active only on Landing hero)
- [ ] No page shows legacy `rounded-2xl shadow-paper` shell outside the grid; outer shell is `border-blueprint max-w 1189`
- [ ] All 11 NAV_ITEMS remain single-sourced and keyboard reachable with visible focus
