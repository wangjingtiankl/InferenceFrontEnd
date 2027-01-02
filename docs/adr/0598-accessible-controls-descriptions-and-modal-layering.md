---
status: accepted
date: 2026-12-04
consolidates:
  - "0289"
  - "0290"
  - "0291"
  - "0292"
  - "0293"
  - "0294"
---

# Frontend ADR-0598: Accessible controls, descriptions, and modal layering

## Context

This domain record consolidates ADR-0289 through ADR-0294. The originals were extracted from source comments on 2026-11-28. Full pre-consolidation bodies and extracted source-comment appendices were removed from the working tree and remain in git history.

## Decision

- **ADR-0289 — Native button semantics define keyboard and double-submit safety.** Use a native submit button for Enter, Space, and assistive semantics, and disable it whenever the gate is incomplete or a mutation is pending.
- **ADR-0290 — Menu roots and trigger use avoid nested interactive controls.** Use a DIV trigger with menu/button ARIA roles, PORTAL its panel, and stop trigger pointer-down bubbling so enclosing stretched links do not navigate.
- **ADR-0291 — Icon-only buttons must expose an accessible name.** Require a human-readable aria-label so icon-only controls are announced.
- **ADR-0292 — Input descriptions have a unique stable DOM association.** Generate an id from useId and bind aria-describedby to the description only when present.
- **ADR-0293 — Modal layering isolates background interaction and preserves trigger focus.** Put the overlay and focus trap in separate PORTAL layers, keep the main root aria-hidden, and make only the backdrop pointer-active so the trigger remains accessible.
- **ADR-0294 — Modal key and fallback capture work through React transitions.** Render children when open, bind a stable onClose callback to the current handler, and pass a function fallback that reads triggerRef at close time.

## Consequences

- **ADR-0289:** Keyboard operation matches platform behavior and the backend receives one submission.
- **ADR-0290:** Keyboard and screen-reader roles remain clear without nested buttons.
- **ADR-0291:** All instances are identifiable without visible text.
- **ADR-0292:** Descriptions are announced reliably without dangling relationships.
- **ADR-0293:** Background content is inert to pointers but still available as the focus-return target.
- **ADR-0294:** Closing is safe even if the trigger detached after opening and no stale callback is captured.

