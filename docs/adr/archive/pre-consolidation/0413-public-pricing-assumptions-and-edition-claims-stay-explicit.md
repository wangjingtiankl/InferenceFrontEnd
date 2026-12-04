---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0413-public-pricing-assumptions-and-edition-claims-stay-explicit.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: a05756a8c2e04dbd035c53480fa5474cf2b4733466968909f65fa8668f5f7871
---

# Frontend ADR-0413: Public pricing assumptions and edition claims stay explicit

## Context

pricing.tsx explains workload assumptions, public edition, and starting-price scope.

## Decision

Tie every displayed price to its declared workload and edition, keep the default workload consistent with comparison, and label starting-price claims as starting points rather than universal totals.

## Consequences

Visitors can compare like-for-like offers and are not led to apply the lowest price to every workload.

See [archived source comments](archive/source-comments/0413-public-pricing-assumptions-and-edition-claims-stay-explicit.md).
