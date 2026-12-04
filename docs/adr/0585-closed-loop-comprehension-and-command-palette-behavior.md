---
status: accepted
date: 2026-12-04
consolidates:
  - "0211"
  - "0212"
  - "0213"
  - "0214"
  - "0215"
  - "0216"
---

# Frontend ADR-0585: Closed-loop comprehension and command palette behavior

## Context

This domain record consolidates ADR-0211 through ADR-0216. The originals were extracted from source comments on 2026-11-28; their full bodies remain in the pre-consolidation archive, and source-comment appendices remain in the separate source-comment archive.

## Decision

- **ADR-0211 — Closed-loop text measurement and mobile fallback preserve comprehension.** Remount the engine after a language change so text boxes refresh. On narrow screens omit the figure and expose its meaning through the localized role=img label.
- **ADR-0212 — Closed-loop payloads tell a single moving-not-copying story.** Show only one payload at a time. Treat the three numbers as moving back to training, so the deployment group leaves together.
- **ADR-0213 — Shockwave ring coordinates are runtime-derived.** Treat JSX cx/cy values as placeholders; the renderer positions each ring at the package entry point of its segment.
- **ADR-0214 — Command palette memoization follows react-i18next function identity.** Keep tr as a type assertion rather than a wrapper. Depend on tr/t, which react-i18next rebinds on languageChanged; i18n.language is redundant.
- **ADR-0215 — Command palette searches the white-labelled deployment promise.** Search deployment identity and user-visible promise fields, never a retired GPU/card field.
- **ADR-0216 — Command palette clamps selection during render and restores the visible trigger.** Clamp the active index in the same render as the filtered list. Expose the visible trigger through a getter for Modal cleanup.

## Consequences

- **ADR-0211:** Labels do not overflow after translation, and the hero keeps its primary claim and CTA in the first viewport. See [archived source comments](archive/source-comments/0211-closed-loop-text-measurement-and-mobile-fallback-preserve-comprehension.md).
- **ADR-0212:** The visual narrative remains legible and preserves the intended data-reuse semantics. See [archived source comments](archive/source-comments/0212-closed-loop-payloads-tell-a-single-moving-not-copying-story.md).
- **ADR-0213:** First-frame markup remains valid while playback follows actual path geometry. See [archived source comments](archive/source-comments/0213-shockwave-ring-coordinates-are-runtime-derived.md).
- **ADR-0214:** Language switches recompute labels without a second trigger or stale memo. See [archived source comments](archive/source-comments/0214-command-palette-memoization-follows-react-i18next-function-identity.md).
- **ADR-0215:** The palette cannot resurrect machine details that the product surface deliberately hides. See [archived source comments](archive/source-comments/0215-command-palette-searches-the-white-labelled-deployment-promise.md).
- **ADR-0216:** No frame highlights a missing option, and focus returns to the control the user actually used. See [archived source comments](archive/source-comments/0216-command-palette-clamps-selection-during-render-and-restores-the-visible-trigger.md).

## Sources

- [ADR-0211 — Closed-loop text measurement and mobile fallback preserve comprehension](archive/pre-consolidation/0211-closed-loop-text-measurement-and-mobile-fallback-preserve-comprehension.md)
- [ADR-0212 — Closed-loop payloads tell a single moving-not-copying story](archive/pre-consolidation/0212-closed-loop-payloads-tell-a-single-moving-not-copying-story.md)
- [ADR-0213 — Shockwave ring coordinates are runtime-derived](archive/pre-consolidation/0213-shockwave-ring-coordinates-are-runtime-derived.md)
- [ADR-0214 — Command palette memoization follows react-i18next function identity](archive/pre-consolidation/0214-command-palette-memoization-follows-react-i18next-function-identity.md)
- [ADR-0215 — Command palette searches the white-labelled deployment promise](archive/pre-consolidation/0215-command-palette-searches-the-white-labelled-deployment-promise.md)
- [ADR-0216 — Command palette clamps selection during render and restores the visible trigger](archive/pre-consolidation/0216-command-palette-clamps-selection-during-render-and-restores-the-visible-trigger.md)
