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

This domain record consolidates ADR-0271 through ADR-0276. The originals were extracted from source comments on 2026-11-28; their full bodies remain in the pre-consolidation archive, and source-comment appendices remain in the separate source-comment archive.

## Decision

- **ADR-0271 — Ticket landing and training claims use the wraparound-safe row clock.** Calculate arrival wipes and claimed cells from rowSince rather than raw depT.
- **ADR-0272 — Dynamic card stroke and filter use custom properties.** Drive card outline and filter through --cStroke and --cFilter.
- **ADR-0273 — Claim visibility and evaluation reset are deliberately timed.** Keep the tick strip visible until claims land, and reset evaluation progress at training start so old scores collapse before new ones appear.
- **ADR-0274 — Readout wipes finish before the next counter change.** Keep each wipe duration shorter than the interval between counter updates.
- **ADR-0275 — Numeric readout layout reserves physical card boundaries.** Keep the training row left of the X-ray slot and the deployment row inside the right margin while distributing measured widths.
- **ADR-0276 — Closed-loop timeline is a single director table with two explicit clocks.** Keep rhythm in buildTimeline, define gn and depT separately, attach the post-deployment reveal to depT, and retain gn for geometry.

## Consequences

- **ADR-0271:** Numbers land and are claimed continuously across wraparound. See [archived source comments](archive/source-comments/0271-ticket-landing-and-training-claims-use-the-wraparound-safe-row-clock.md).
- **ADR-0272:** Active card highlights remain visible under the stylesheet cascade. See [archived source comments](archive/source-comments/0272-dynamic-card-stroke-and-filter-use-custom-properties.md).
- **ADR-0273:** The mechanism is understandable and scores do not jump between cycles. See [archived source comments](archive/source-comments/0273-claim-visibility-and-evaluation-reset-are-deliberately-timed.md).
- **ADR-0274:** Readouts never remain half-wiped when their value changes. See [archived source comments](archive/source-comments/0274-readout-wipes-finish-before-the-next-counter-change.md).
- **ADR-0275:** Numbers remain readable without colliding with adjacent mechanisms. See [archived source comments](archive/source-comments/0275-numeric-readout-layout-reserves-physical-card-boundaries.md).
- **ADR-0276:** Timing changes have one owner and the seam is not a set of special cases. See [archived source comments](archive/source-comments/0276-closed-loop-timeline-is-a-single-director-table-with-two-explicit-clocks.md).

## Sources

- [ADR-0271 — Ticket landing and training claims use the wraparound-safe row clock](archive/pre-consolidation/0271-ticket-landing-and-training-claims-use-the-wraparound-safe-row-clock.md)
- [ADR-0272 — Dynamic card stroke and filter use custom properties](archive/pre-consolidation/0272-dynamic-card-stroke-and-filter-use-custom-properties.md)
- [ADR-0273 — Claim visibility and evaluation reset are deliberately timed](archive/pre-consolidation/0273-claim-visibility-and-evaluation-reset-are-deliberately-timed.md)
- [ADR-0274 — Readout wipes finish before the next counter change](archive/pre-consolidation/0274-readout-wipes-finish-before-the-next-counter-change.md)
- [ADR-0275 — Numeric readout layout reserves physical card boundaries](archive/pre-consolidation/0275-numeric-readout-layout-reserves-physical-card-boundaries.md)
- [ADR-0276 — Closed-loop timeline is a single director table with two explicit clocks](archive/pre-consolidation/0276-closed-loop-timeline-is-a-single-director-table-with-two-explicit-clocks.md)
