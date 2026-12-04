---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0394-landing-comparison-and-calculator-share-one-pricing-model.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 292175aa585d8f3209f65b3e498558aef8b29a4119953aef76950562e21a4858
---

# Frontend ADR-0394: Landing comparison and calculator share one pricing model

## Context

compare.tsx consumes the same monthly comparison model and round semantics as the pricing calculator.

## Decision

Colocate the two operations with their definitions and delegate calculations to the shared monthlyComparison function. Never copy formulas into the comparison component.

## Consequences

Changing rates, rounding, or pricing rules cannot make the two public surfaces disagree.

See [archived source comments](archive/source-comments/0394-landing-comparison-and-calculator-share-one-pricing-model.md).
