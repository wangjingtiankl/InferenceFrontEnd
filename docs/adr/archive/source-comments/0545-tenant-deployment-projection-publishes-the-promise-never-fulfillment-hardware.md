---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0545-tenant-deployment-projection-publishes-the-promise-never-fulfillment-hardware.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: b534b165c7423913ec5b2da2d76ecdc32061b475ec4d943e4489a9c00229a85a
---

# Frontend ADR-0545: Tenant deployment projection publishes the promise, never fulfillment hardware

## Context

Rows retain fulfillment hardware but tenant entity is purchased promise.

## Decision

Projection omits card type/count, topology, runtime and idle timeout while publishing declaredSpec/reservedDuration. Pre-contract rows keep both null for legacy badge rather than invented terms.

## Consequences

Historical rows remain representable and machines stay hidden.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/handlers/util.ts:264`

```text
/** The tenant-facing deployment entity (ADR-0052 ticket #47) — the PROMISE,
 *  never the machine. The row keeps the card type, the card count, the
 *  topology, the runtime config and the idle timeout as fulfillment evidence;
 *  they are simply not published. A row bought before the promise contract
 *  publishes `declaredSpec: null` + `reservedDuration: null` — the console
 *  renders a 历史包 badge rather than an invented promise. */
```
