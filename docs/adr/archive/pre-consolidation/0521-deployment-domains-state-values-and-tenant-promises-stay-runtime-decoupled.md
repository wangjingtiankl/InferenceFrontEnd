---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0521-deployment-domains-state-values-and-tenant-promises-stay-runtime-decoupled.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 001b7d1f1494a8c69609924d4e9dde992ef211255b62012a842a6be5657655e0
---

# Frontend ADR-0521: Deployment domains, state values, and tenant promises stay runtime-decoupled

## Context

Reserved buy/options/renew are separate surfaces over shared pricing; machine band table is retired.

## Decision

Mock keeps its own state values to avoid src runtime coupling. Tenant rows publish declaredSpec/reservedDuration promise; hardware/topology/runtime/idle stay fulfillment evidence and price comes from quote.

## Consequences

Mock stays decoupled and tenants cannot select/infer machines.

See [archived source comments](archive/source-comments/0521-deployment-domains-state-values-and-tenant-promises-stay-runtime-decoupled.md).
