---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0165-inference-billing-exposes-money-not-cost-basis.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 732d198642b630cd598c4c0813e6416a1e6ae01ceb929fb37e098f67a80b518f
---

# Frontend ADR-0165: Inference billing exposes money, not cost basis

## Context

Inference billing lines refine optional generated fields and omit provider, source-cost, rate, and card facts.

## Decision

Require the tenant reconciliation fields, keep costCny nullable for covered units, and expose only settled money and grant provenance.

## Consequences

Tenant billing cannot reveal or reconstruct platform economics and card configuration.

See [archived source comments](archive/source-comments/0165-inference-billing-exposes-money-not-cost-basis.md).
