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

This domain record consolidates ADR-0265 through ADR-0270. The originals were extracted from source comments on 2026-11-28. Full pre-consolidation bodies and extracted source-comment appendices were removed from the working tree and remain in git history.

## Decision

- **ADR-0265 — Time and arc-length inversion share one sampled curve.** Use the same lookup table for both directions and keep inversion on the same timeline.
- **ADR-0266 — Closed-loop renderer keeps colors themeable and respects CSS geometry precedence.** Keep colors as var/color-mix expressions and use custom properties for gate geometry because CSS geometry overrides presentation attributes.
- **ADR-0267 — Text wipes use measured boundaries and stable anchors.** Cache boxes by id, content, and font size; measure after language/breakpoint changes; fade right-aligned strings whole; keep default gate width when measurement fails.
- **ADR-0268 — Flow-light cadence is derived from path length.** Offset the dash pattern by wrapped arc length and use one quarter of total length as its period.
- **ADR-0269 — Ticket fan spacing and orientation follow measured geometry.** Space the fan by ticket height, share the middle ticket tangent, and normalize rotation to keep ticket faces upright.
- **ADR-0270 — Package compression and number movement preserve the narrative.** Use a bounded compression window that returns to full scale at training, reveal the numbers after deployment, and fade the group as tickets take them away.

## Consequences

- **ADR-0265:** Static and animated frames land at identical positions and phases.
- **ADR-0266:** Theme changes remain live and script updates are not hidden by the stylesheet.
- **ADR-0267:** Wipes do not split characters, stale measurements do not survive translation, and non-measuring environments retain a fallback.
- **ADR-0268:** Light stays attached to package motion and remains consistent after geometry changes.
- **ADR-0269:** Tickets do not overlap through their width or appear upside down.
- **ADR-0270:** The animation communicates transformation and reuse rather than duplication.

