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

This domain record consolidates ADR-0403 through ADR-0408. The originals were extracted from source comments on 2026-11-28; their full bodies remain in the pre-consolidation archive, and source-comment appendices remain in the separate source-comment archive.

## Decision

- **ADR-0403 — Landing hero prices come from the public generated rate card.** Read starting prices and related public claims from the generated rate card and shared formatting, never from hand-entered numbers.
- **ADR-0404 — Landing hero layout keeps text and streaming visualization independent.** Use a stable two-column layout with the visual as a supporting layer, and let text reflow independently on narrow screens.
- **ADR-0405 — Landing hero closed-loop copy remains explicit on mobile.** Keep the operational meaning in readable copy rather than relying on decoration, and avoid duplicate mobile-only claims.
- **ADR-0406 — Landing hero secondary indicators avoid false live-data claims.** Present these elements as illustrative interface cues rather than real-time customer metrics; preserve local-time or placeholder semantics and avoid duplicating live badges.
- **ADR-0407 — Landing mechanism explains the reserved-access model without invented guarantees.** Use the mechanism section to state the reservation and delivery contract, distinguish it from a benchmark guarantee, and keep scaling claims bounded by published service limits.
- **ADR-0408 — Landing mechanism uses a consistent three-step vocabulary.** Keep step labels aligned with the actual reserve-to-serve flow and use existing customer scenarios rather than introducing unverified proof points.

## Consequences

- **ADR-0403:** Published prices and rounding stay aligned with pricing and comparison surfaces. See [archived source comments](archive/source-comments/0403-landing-hero-prices-come-from-the-public-generated-rate-card.md).
- **ADR-0404:** Long translations and stream updates do not shift the primary message or overlap controls. See [archived source comments](archive/source-comments/0404-landing-hero-layout-keeps-text-and-streaming-visualization-independent.md).
- **ADR-0405:** The value proposition survives small screens and reduced visual treatments. See [archived source comments](archive/source-comments/0405-landing-hero-closed-loop-copy-remains-explicit-on-mobile.md).
- **ADR-0406:** The visual does not imply telemetry or verification that is not actually available. See [archived source comments](archive/source-comments/0406-landing-hero-secondary-indicators-avoid-false-live-data-claims.md).
- **ADR-0407:** The explanation is concrete without promising unsupported throughput, availability, or hardware. See [archived source comments](archive/source-comments/0407-landing-mechanism-explains-the-reserved-access-model-without-invented-guarantees.md).
- **ADR-0408:** Readers can map the mechanism to real workflows without contradictory terminology. See [archived source comments](archive/source-comments/0408-landing-mechanism-uses-a-consistent-three-step-vocabulary.md).

## Sources

- [ADR-0403 — Landing hero prices come from the public generated rate card](archive/pre-consolidation/0403-landing-hero-prices-come-from-the-public-generated-rate-card.md)
- [ADR-0404 — Landing hero layout keeps text and streaming visualization independent](archive/pre-consolidation/0404-landing-hero-layout-keeps-text-and-streaming-visualization-independent.md)
- [ADR-0405 — Landing hero closed-loop copy remains explicit on mobile](archive/pre-consolidation/0405-landing-hero-closed-loop-copy-remains-explicit-on-mobile.md)
- [ADR-0406 — Landing hero secondary indicators avoid false live-data claims](archive/pre-consolidation/0406-landing-hero-secondary-indicators-avoid-false-live-data-claims.md)
- [ADR-0407 — Landing mechanism explains the reserved-access model without invented guarantees](archive/pre-consolidation/0407-landing-mechanism-explains-the-reserved-access-model-without-invented-guarantees.md)
- [ADR-0408 — Landing mechanism uses a consistent three-step vocabulary](archive/pre-consolidation/0408-landing-mechanism-uses-a-consistent-three-step-vocabulary.md)
