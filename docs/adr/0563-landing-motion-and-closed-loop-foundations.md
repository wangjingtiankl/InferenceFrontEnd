---
status: accepted
date: 2026-12-04
consolidates:
  - "0079"
  - "0080"
  - "0081"
  - "0082"
  - "0083"
  - "0084"
---

# Frontend ADR-0563: Landing motion and closed-loop foundations

## Context

This domain record consolidates ADR-0079 through ADR-0084. The originals were extracted from source comments on 2026-11-28. Full pre-consolidation bodies and extracted source-comment appendices were removed from the working tree and remain in git history.

## Decision

- **ADR-0079 — Landing reveal cascade ordering.** Share observer state where appropriate, separate grid/header delays, explicitly delay child six, and use fallback ordering for later blocks.
- **ADR-0080 — Use-case rotation timer and progress line stay synchronized.** Keep the 9s literal synchronized with UC_ROTATE_MS, remount on item change, pause both together, and omit the line for reduced motion.
- **ADR-0081 — Closed-loop reduced-motion terminal frame.** Let the script render the terminal frame and disable the remaining CSS loop.
- **ADR-0082 — Stream ambience geometry across narrow screens.** Scale width with viewport, reserve travel for the full comet/head, and use measured vertical bands per breakpoint.
- **ADR-0083 — Native control theming and clipping contract.** Use appearance:none and token gradients for select arrows, theme file-selector-button surfaces, and tune line height to Input h-10/py-2.
- **ADR-0084 — Landing theme override beats all cascade sources.** Scope the landing override strongly enough for all three while leaving console values unchanged.

## Consequences

- **ADR-0079:** New children must not enter out of order; duration/delay changes require checking the whole sequence.
- **ADR-0080:** Rotation changes require CSS and component edits; treating it as a generic token would hide the cross-file contract.
- **ADR-0081:** The static scene stays complete without a spinning gate; engine and CSS behavior must be checked together.
- **ADR-0082:** Width, breakpoint and travel changes require rechecking entry/exit continuity.
- **ADR-0083:** Input sizing or token changes require rechecking native control clipping and contrast.
- **ADR-0084:** New selectors/import order can break it; console tokens remain independently owned.

