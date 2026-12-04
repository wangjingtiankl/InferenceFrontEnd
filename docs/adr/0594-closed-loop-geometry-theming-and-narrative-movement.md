---
status: accepted
date: 2026-12-04
consolidates:
  - "0265"
  - "0266"
  - "0267"
  - "0268"
  - "0269"
  - "0270"
---

# Frontend ADR-0594: Closed-loop geometry, theming, and narrative movement

## Context

This domain record consolidates ADR-0265 through ADR-0270. The originals were extracted from source comments on 2026-11-28; their full bodies remain in the pre-consolidation archive, and source-comment appendices remain in the separate source-comment archive.

## Decision

- **ADR-0265 — Time and arc-length inversion share one sampled curve.** Use the same lookup table for both directions and keep inversion on the same timeline.
- **ADR-0266 — Closed-loop renderer keeps colors themeable and respects CSS geometry precedence.** Keep colors as var/color-mix expressions and use custom properties for gate geometry because CSS geometry overrides presentation attributes.
- **ADR-0267 — Text wipes use measured boundaries and stable anchors.** Cache boxes by id, content, and font size; measure after language/breakpoint changes; fade right-aligned strings whole; keep default gate width when measurement fails.
- **ADR-0268 — Flow-light cadence is derived from path length.** Offset the dash pattern by wrapped arc length and use one quarter of total length as its period.
- **ADR-0269 — Ticket fan spacing and orientation follow measured geometry.** Space the fan by ticket height, share the middle ticket tangent, and normalize rotation to keep ticket faces upright.
- **ADR-0270 — Package compression and number movement preserve the narrative.** Use a bounded compression window that returns to full scale at training, reveal the numbers after deployment, and fade the group as tickets take them away.

## Consequences

- **ADR-0265:** Static and animated frames land at identical positions and phases. See [archived source comments](archive/source-comments/0265-time-and-arc-length-inversion-share-one-sampled-curve.md).
- **ADR-0266:** Theme changes remain live and script updates are not hidden by the stylesheet. See [archived source comments](archive/source-comments/0266-closed-loop-renderer-keeps-colors-themeable-and-respects-css-geometry-precedence.md).
- **ADR-0267:** Wipes do not split characters, stale measurements do not survive translation, and non-measuring environments retain a fallback. See [archived source comments](archive/source-comments/0267-text-wipes-use-measured-boundaries-and-stable-anchors.md).
- **ADR-0268:** Light stays attached to package motion and remains consistent after geometry changes. See [archived source comments](archive/source-comments/0268-flow-light-cadence-is-derived-from-path-length.md).
- **ADR-0269:** Tickets do not overlap through their width or appear upside down. See [archived source comments](archive/source-comments/0269-ticket-fan-spacing-and-orientation-follow-measured-geometry.md).
- **ADR-0270:** The animation communicates transformation and reuse rather than duplication. See [archived source comments](archive/source-comments/0270-package-compression-and-number-movement-preserve-the-narrative.md).

## Sources

- [ADR-0265 — Time and arc-length inversion share one sampled curve](archive/pre-consolidation/0265-time-and-arc-length-inversion-share-one-sampled-curve.md)
- [ADR-0266 — Closed-loop renderer keeps colors themeable and respects CSS geometry precedence](archive/pre-consolidation/0266-closed-loop-renderer-keeps-colors-themeable-and-respects-css-geometry-precedence.md)
- [ADR-0267 — Text wipes use measured boundaries and stable anchors](archive/pre-consolidation/0267-text-wipes-use-measured-boundaries-and-stable-anchors.md)
- [ADR-0268 — Flow-light cadence is derived from path length](archive/pre-consolidation/0268-flow-light-cadence-is-derived-from-path-length.md)
- [ADR-0269 — Ticket fan spacing and orientation follow measured geometry](archive/pre-consolidation/0269-ticket-fan-spacing-and-orientation-follow-measured-geometry.md)
- [ADR-0270 — Package compression and number movement preserve the narrative](archive/pre-consolidation/0270-package-compression-and-number-movement-preserve-the-narrative.md)
