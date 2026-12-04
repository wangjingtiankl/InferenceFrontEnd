---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0410-public-landing-prices-describe-workload-not-machine-inventory.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: cdfa31b6966962dcfacb7c6f775c0036a507b6ee5e13961802e5f4fba0fae436
---

# Frontend ADR-0410: Public landing prices describe workload, not machine inventory

## Context

pricing.tsx obtains public tier and model pricing for the landing page.

## Decision

Describe prices through public workload and duration tiers, source them from the generated public rate card, and never expose GPU type/count as a pricing selector.

## Consequences

Public pages stay consistent with reserved/training/billing claim restrictions and backend-owned prices.

See [archived source comments](archive/source-comments/0410-public-landing-prices-describe-workload-not-machine-inventory.md).
