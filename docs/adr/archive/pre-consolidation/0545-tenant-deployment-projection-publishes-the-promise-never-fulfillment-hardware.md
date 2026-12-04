---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0545-tenant-deployment-projection-publishes-the-promise-never-fulfillment-hardware.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 1d34922632082a02d9c65f0be669463d9c76a0c5cd4fef3c8bf4fd1859ec2839
---

# Frontend ADR-0545: Tenant deployment projection publishes the promise, never fulfillment hardware

## Context

Rows retain fulfillment hardware but tenant entity is purchased promise.

## Decision

Projection omits card type/count, topology, runtime and idle timeout while publishing declaredSpec/reservedDuration. Pre-contract rows keep both null for legacy badge rather than invented terms.

## Consequences

Historical rows remain representable and machines stay hidden.

See [archived source comments](archive/source-comments/0545-tenant-deployment-projection-publishes-the-promise-never-fulfillment-hardware.md).
