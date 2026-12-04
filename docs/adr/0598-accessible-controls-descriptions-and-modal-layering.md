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

This domain record consolidates ADR-0289 through ADR-0294. The originals were extracted from source comments on 2026-11-28; their full bodies remain in the pre-consolidation archive, and source-comment appendices remain in the separate source-comment archive.

## Decision

- **ADR-0289 — Native button semantics define keyboard and double-submit safety.** Use a native submit button for Enter, Space, and assistive semantics, and disable it whenever the gate is incomplete or a mutation is pending.
- **ADR-0290 — Menu roots and trigger use avoid nested interactive controls.** Use a DIV trigger with menu/button ARIA roles, PORTAL its panel, and stop trigger pointer-down bubbling so enclosing stretched links do not navigate.
- **ADR-0291 — Icon-only buttons must expose an accessible name.** Require a human-readable aria-label so icon-only controls are announced.
- **ADR-0292 — Input descriptions have a unique stable DOM association.** Generate an id from useId and bind aria-describedby to the description only when present.
- **ADR-0293 — Modal layering isolates background interaction and preserves trigger focus.** Put the overlay and focus trap in separate PORTAL layers, keep the main root aria-hidden, and make only the backdrop pointer-active so the trigger remains accessible.
- **ADR-0294 — Modal key and fallback capture work through React transitions.** Render children when open, bind a stable onClose callback to the current handler, and pass a function fallback that reads triggerRef at close time.

## Consequences

- **ADR-0289:** Keyboard operation matches platform behavior and the backend receives one submission. See [archived source comments](archive/source-comments/0289-native-button-semantics-define-keyboard-and-double-submit-safety.md).
- **ADR-0290:** Keyboard and screen-reader roles remain clear without nested buttons. See [archived source comments](archive/source-comments/0290-menu-roots-and-trigger-use-avoid-nested-interactive-controls.md).
- **ADR-0291:** All instances are identifiable without visible text. See [archived source comments](archive/source-comments/0291-icon-only-buttons-must-expose-an-accessible-name.md).
- **ADR-0292:** Descriptions are announced reliably without dangling relationships. See [archived source comments](archive/source-comments/0292-input-descriptions-have-a-unique-stable-dom-association.md).
- **ADR-0293:** Background content is inert to pointers but still available as the focus-return target. See [archived source comments](archive/source-comments/0293-modal-layering-isolates-background-interaction-and-preserves-trigger-focus.md).
- **ADR-0294:** Closing is safe even if the trigger detached after opening and no stale callback is captured. See [archived source comments](archive/source-comments/0294-modal-key-and-fallback-capture-work-through-react-transitions.md).

## Sources

- [ADR-0289 — Native button semantics define keyboard and double-submit safety](archive/pre-consolidation/0289-native-button-semantics-define-keyboard-and-double-submit-safety.md)
- [ADR-0290 — Menu roots and trigger use avoid nested interactive controls](archive/pre-consolidation/0290-menu-roots-and-trigger-use-avoid-nested-interactive-controls.md)
- [ADR-0291 — Icon-only buttons must expose an accessible name](archive/pre-consolidation/0291-icon-only-buttons-must-expose-an-accessible-name.md)
- [ADR-0292 — Input descriptions have a unique stable DOM association](archive/pre-consolidation/0292-input-descriptions-have-a-unique-stable-dom-association.md)
- [ADR-0293 — Modal layering isolates background interaction and preserves trigger focus](archive/pre-consolidation/0293-modal-layering-isolates-background-interaction-and-preserves-trigger-focus.md)
- [ADR-0294 — Modal key and fallback capture work through React transitions](archive/pre-consolidation/0294-modal-key-and-fallback-capture-work-through-react-transitions.md)
