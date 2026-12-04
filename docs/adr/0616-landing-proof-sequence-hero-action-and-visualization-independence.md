---
status: accepted
date: 2026-12-04
consolidates:
  - "0397"
  - "0398"
  - "0399"
  - "0400"
  - "0401"
  - "0402"
---

# Frontend ADR-0616: Landing proof sequence, hero action, and visualization independence

## Context

This domain record consolidates ADR-0397 through ADR-0402. The originals were extracted from source comments on 2026-11-28; their full bodies remain in the pre-consolidation archive, and source-comment appendices remain in the separate source-comment archive.

## Decision

- **ADR-0397 — Landing comparison stays a teaser with no calculator scope duplication.** Keep the section focused on axes and operational value; do not duplicate calculator controls, methodology detail, or unnecessary subtitles.
- **ADR-0398 — Landing use-case content order encodes the proof sequence.** Keep concrete workflows before abstract platform claims and preserve the intentional card ordering that moves from user problem to operational proof.
- **ADR-0399 — Landing shared typography comes from the loaded subset tokens.** Reuse the shared font-weight and tracking tokens supported by the landing font subset instead of introducing arbitrary weights.
- **ADR-0400 — Landing section indices are the single narrative source of truth.** Use the shared index map for all numbered sections and resolve an unknown identifier to a stable fallback rather than deriving a new order locally.
- **ADR-0401 — Landing hero exposes one auth-aware primary action.** Render one primary action whose label and destination come from the shared auth-aware CTA contract; do not add a competing conversion button.
- **ADR-0402 — Landing hero crosshair uses direct DOM updates.** Update the decorative element through a ref during pointer events rather than React state, and remove listeners on cleanup.

## Consequences

- **ADR-0397:** The landing narrative stays concise and the calculator remains the single place for parameter exploration. See [archived source comments](archive/source-comments/0397-landing-comparison-stays-a-teaser-with-no-calculator-scope-duplication.md).
- **ADR-0398:** Readers encounter relevant use cases before broad capability language. See [archived source comments](archive/source-comments/0398-landing-use-case-content-order-encodes-the-proof-sequence.md).
- **ADR-0399:** Headings remain visually consistent and the browser does not synthesize unsupported faces. See [archived source comments](archive/source-comments/0399-landing-shared-typography-comes-from-the-loaded-subset-tokens.md).
- **ADR-0400:** Navigation, rail highlighting, and section numbering remain synchronized as the page changes. See [archived source comments](archive/source-comments/0400-landing-section-indices-are-the-single-narrative-source-of-truth.md).
- **ADR-0401:** The first screen has a clear action and signed-in versus signed-out routing stays consistent with navigation. See [archived source comments](archive/source-comments/0401-landing-hero-exposes-one-auth-aware-primary-action.md).
- **ADR-0402:** Pointer movement does not cause component rerenders or retain stale listeners. See [archived source comments](archive/source-comments/0402-landing-hero-crosshair-uses-direct-dom-updates.md).

## Sources

- [ADR-0397 — Landing comparison stays a teaser with no calculator scope duplication](archive/pre-consolidation/0397-landing-comparison-stays-a-teaser-with-no-calculator-scope-duplication.md)
- [ADR-0398 — Landing use-case content order encodes the proof sequence](archive/pre-consolidation/0398-landing-use-case-content-order-encodes-the-proof-sequence.md)
- [ADR-0399 — Landing shared typography comes from the loaded subset tokens](archive/pre-consolidation/0399-landing-shared-typography-comes-from-the-loaded-subset-tokens.md)
- [ADR-0400 — Landing section indices are the single narrative source of truth](archive/pre-consolidation/0400-landing-section-indices-are-the-single-narrative-source-of-truth.md)
- [ADR-0401 — Landing hero exposes one auth-aware primary action](archive/pre-consolidation/0401-landing-hero-exposes-one-auth-aware-primary-action.md)
- [ADR-0402 — Landing hero crosshair uses direct DOM updates](archive/pre-consolidation/0402-landing-hero-crosshair-uses-direct-dom-updates.md)
