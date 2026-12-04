---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0415-per-use-pricing-cards-expose-billing-shape-without-unimplemented-amounts.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 6d5bbe4a7f8ab09df0047de7b5d21befd3377f2b77d5798d535dc1d5405655e3
---

# Frontend ADR-0415: Per-use pricing cards expose billing shape without unimplemented amounts

## Context

pricing.tsx includes per-use cards alongside subscription-style offers.

## Decision

Show verifiable billing fields and usage shape; omit amount claims that the generated rate card does not support.

## Consequences

The cards explain how billing works without publishing fabricated per-use prices.

See [archived source comments](archive/source-comments/0415-per-use-pricing-cards-expose-billing-shape-without-unimplemented-amounts.md).
