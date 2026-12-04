---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0403-landing-hero-prices-come-from-the-public-generated-rate-card.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 92c50dea8c8fdd261c685fee7184c949dd7db549b0724849f209002d5bb55229
---

# Frontend ADR-0403: Landing hero prices come from the public generated rate card

## Context

hero.tsx displays starting-price and comparison claims derived from public pricing data.

## Decision

Read starting prices and related public claims from the generated rate card and shared formatting, never from hand-entered numbers.

## Consequences

Published prices and rounding stay aligned with pricing and comparison surfaces.

See [archived source comments](archive/source-comments/0403-landing-hero-prices-come-from-the-public-generated-rate-card.md).
