---
status: accepted
date: 2026-12-04
consolidates:
  - "0259"
  - "0260"
  - "0261"
  - "0262"
  - "0263"
  - "0264"
---

# Frontend ADR-0593: Closed-loop localization, narrative timing, and curve math

## Context

This domain record consolidates ADR-0259 through ADR-0264. The originals were extracted from source comments on 2026-11-28. Full pre-consolidation bodies and extracted source-comment appendices were removed from the working tree and remain in git history.

## Decision

- **ADR-0259 — Engine can draw before localized copy is ready.** Fall back to empty strings when scene copy is unavailable.
- **ADR-0260 — Closed-loop seam placement front-loads the story.** Place the gate flip and three-number return within roughly the first 15% of the loop.
- **ADR-0261 — Closed-loop geometry is pre-sampled with one typed-array assertion.** Measure hidden paths once, pre-sample the table, avoid runtime getPointAtLength, and centralize the safe index assertion in num().
- **ADR-0262 — Ticket readability sets the reflow speed.** Use a 62 units/second plateau rather than the old 128.6 so labels have time to be read.
- **ADR-0263 — Phase and window math wrap across the loop seam.** Use wraparound arithmetic for phaseT and winBox rather than ordinary bounded division.
- **ADR-0264 — Velocity transitions converge and short segments interpolate linearly.** Make both sides of each boundary equal the midpoint speed; interpolate linearly where transition windows overlap on short segments.

## Consequences

- **ADR-0259:** Initial geometry and animation setup do not depend on translation initialization order.
- **ADR-0260:** Viewers see the central mechanism quickly instead of waiting through most of the cycle.
- **ADR-0261:** Playback stays cheap and sampling code is not flooded with fallback operators.
- **ADR-0262:** Reflow remains legible at the cost of a deliberately slower segment.
- **ADR-0263:** Cards and events remain continuous instead of resetting at zero.
- **ADR-0264:** The package does not visibly accelerate or decelerate in discrete steps.

