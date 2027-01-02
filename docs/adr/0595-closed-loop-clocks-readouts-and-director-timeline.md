---
status: accepted
date: 2026-12-04
consolidates:
  - "0271"
  - "0272"
  - "0273"
  - "0274"
  - "0275"
  - "0276"
---

# Frontend ADR-0595: Closed-loop clocks, readouts, and director timeline

## Context

This domain record consolidates ADR-0271 through ADR-0276. The originals were extracted from source comments on 2026-11-28. Full pre-consolidation bodies and extracted source-comment appendices were removed from the working tree and remain in git history.

## Decision

- **ADR-0271 — Ticket landing and training claims use the wraparound-safe row clock.** Calculate arrival wipes and claimed cells from rowSince rather than raw depT.
- **ADR-0272 — Dynamic card stroke and filter use custom properties.** Drive card outline and filter through --cStroke and --cFilter.
- **ADR-0273 — Claim visibility and evaluation reset are deliberately timed.** Keep the tick strip visible until claims land, and reset evaluation progress at training start so old scores collapse before new ones appear.
- **ADR-0274 — Readout wipes finish before the next counter change.** Keep each wipe duration shorter than the interval between counter updates.
- **ADR-0275 — Numeric readout layout reserves physical card boundaries.** Keep the training row left of the X-ray slot and the deployment row inside the right margin while distributing measured widths.
- **ADR-0276 — Closed-loop timeline is a single director table with two explicit clocks.** Keep rhythm in buildTimeline, define gn and depT separately, attach the post-deployment reveal to depT, and retain gn for geometry.

## Consequences

- **ADR-0271:** Numbers land and are claimed continuously across wraparound.
- **ADR-0272:** Active card highlights remain visible under the stylesheet cascade.
- **ADR-0273:** The mechanism is understandable and scores do not jump between cycles.
- **ADR-0274:** Readouts never remain half-wiped when their value changes.
- **ADR-0275:** Numbers remain readable without colliding with adjacent mechanisms.
- **ADR-0276:** Timing changes have one owner and the seam is not a set of special cases.

