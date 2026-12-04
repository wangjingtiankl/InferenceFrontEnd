---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0473-tenant-facing-machine-data-confidentiality.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: b57124908371f51b77f11f95496c867319c743e399351ea4bc7751b3f9683756
---

# Frontend ADR-0473: Tenant-facing machine-data confidentiality

## Context

Tenant deployment, training, eval, menu, refusal, and billing faces must not reveal platform machine selection or cost basis.

## Decision

Tenants declare work or a service promise; the platform chooses and prices the machine. Card identity, count, card-seconds, runtime details, and cost basis remain internal fulfillment or metering evidence. Tenant prices are quoted or charged amounts, not machine facts.

## Consequences

Tenant wires cannot be reverse-engineered into card configuration or rate bands, and the mock does not teach the console to depend on hidden fields.

See [archived source comments](archive/source-comments/0473-tenant-facing-machine-data-confidentiality.md).
