---
status: accepted
date: 2026-12-04
consolidates:
  - "0403"
  - "0404"
  - "0405"
  - "0406"
  - "0407"
  - "0408"
---

# Frontend ADR-0617: Hero pricing, mechanism claims, and public price semantics

## Context

This domain record consolidates ADR-0403 through ADR-0408. The originals were extracted from source comments on 2026-11-28. Full pre-consolidation bodies and extracted source-comment appendices were removed from the working tree and remain in git history.

## Decision

- **ADR-0403 — Landing hero prices come from the public generated rate card.** Read starting prices and related public claims from the generated rate card and shared formatting, never from hand-entered numbers.
- **ADR-0404 — Landing hero layout keeps text and streaming visualization independent.** Use a stable two-column layout with the visual as a supporting layer, and let text reflow independently on narrow screens.
- **ADR-0405 — Landing hero closed-loop copy remains explicit on mobile.** Keep the operational meaning in readable copy rather than relying on decoration, and avoid duplicate mobile-only claims.
- **ADR-0406 — Landing hero secondary indicators avoid false live-data claims.** Present these elements as illustrative interface cues rather than real-time customer metrics; preserve local-time or placeholder semantics and avoid duplicating live badges.
- **ADR-0407 — Landing mechanism explains the reserved-access model without invented guarantees.** Use the mechanism section to state the reservation and delivery contract, distinguish it from a benchmark guarantee, and keep scaling claims bounded by published service limits.
- **ADR-0408 — Landing mechanism uses a consistent three-step vocabulary.** Keep step labels aligned with the actual reserve-to-serve flow and use existing customer scenarios rather than introducing unverified proof points.

## Consequences

- **ADR-0403:** Published prices and rounding stay aligned with pricing and comparison surfaces.
- **ADR-0404:** Long translations and stream updates do not shift the primary message or overlap controls.
- **ADR-0405:** The value proposition survives small screens and reduced visual treatments.
- **ADR-0406:** The visual does not imply telemetry or verification that is not actually available.
- **ADR-0407:** The explanation is concrete without promising unsupported throughput, availability, or hardware.
- **ADR-0408:** Readers can map the mechanism to real workflows without contradictory terminology.

