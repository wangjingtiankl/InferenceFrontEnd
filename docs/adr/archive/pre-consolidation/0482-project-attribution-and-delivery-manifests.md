---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0482-project-attribution-and-delivery-manifests.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: c0fffe8ac51e3b2a07724b1332832f34693c33843d93c0a83d1ff68bc73f3caa
---

# Frontend ADR-0482: Project attribution and delivery manifests

## Context

Projects add an org-owned client attribution dimension to workloads, charges, and deliverables.

## Decision

Foreign projects are invisible. Archived projects remain readable but reject new attribution. Usage rollups include attributable settlement debits, exclude storage debits and credits, and order newest first. Delivery manifests reference endpoints, reports, versions, and adapters for white-label export. Checkout trades carry orderId so reconciliation settles the order rather than the wallet.

## Consequences

Client attribution cannot cross orgs or mutate archived projects, and packaged deliverables retain resolvable references.

See [archived source comments](archive/source-comments/0482-project-attribution-and-delivery-manifests.md).
