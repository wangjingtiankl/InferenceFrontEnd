---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0521-deployment-domains-state-values-and-tenant-promises-stay-runtime-decoupled.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: a3a5ae9a681df8665a7328c70ea4fb8f2b0ce4fe4495f70fe6cc3521cee8727d
---

# Frontend ADR-0521: Deployment domains, state values, and tenant promises stay runtime-decoupled

## Context

Reserved buy/options/renew are separate surfaces over shared pricing; machine band table is retired.

## Decision

Mock keeps its own state values to avoid src runtime coupling. Tenant rows publish declaredSpec/reservedDuration promise; hardware/topology/runtime/idle stay fulfillment evidence and price comes from quote.

## Consequences

Mock stays decoupled and tenants cannot select/infer machines.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/handlers/registry/deployments.ts:1`, `mock/handlers/registry/deployments.ts:2`, `mock/handlers/registry/deployments.ts:3`, `mock/handlers/registry/deployments.ts:4`, `mock/handlers/registry/deployments.ts:5`, `mock/handlers/registry/deployments.ts:6`, `mock/handlers/registry/deployments.ts:7`, `mock/handlers/registry/deployments.ts:9`, `mock/handlers/registry/deployments.ts:10`, `mock/handlers/registry/deployments.ts:11`, `mock/handlers/registry/deployments.ts:12`, `mock/handlers/registry/deployments.ts:24`

```text
// GPU catalog/capacity + deployment lifecycle — tenant-side create/list/patch/
// delete, timeline, and the reserved (Track B prepaid) routes. The reserved
// domain is split by surface, mirroring the backend (ADR-0052 ticket #47):
// ./reserved.ts (the buy path), ./reservedOptions.ts (the menu read face),
// ./reservedRenew.ts (the renewal) — all three on the shared basis in
// ./reservedBasis.ts. The published band table is retired (ADR-0052
// §billing face): the band is machine, so the tenant's price is the quote's.
// The deployment entity is a purchase PROMISE (`declaredSpec` +
// `reservedDuration`), never a machine: the row keeps the machine facts as
// fulfillment evidence, the wire does not publish them (see
// `toWireDeployment`).
/** The deployment state enum — the mock keeps its OWN copy of the wire values:
 *  a VALUE import from src/lib/states would couple the mock bundle to the
 *  console (the mock stays runtime-independent of src/). */
```
