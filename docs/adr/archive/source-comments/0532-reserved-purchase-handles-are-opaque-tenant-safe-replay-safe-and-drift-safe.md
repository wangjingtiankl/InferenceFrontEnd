---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0532-reserved-purchase-handles-are-opaque-tenant-safe-replay-safe-and-drift-safe.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 2b98d31b894388ff3f6e938f2be3d9f187693db2dce2e065a0d2cb79d650c4ce
---

# Frontend ADR-0532: Reserved purchase handles are opaque, tenant-safe, replay-safe, and drift-safe

## Context

Handle is purchase idempotency key and names the frozen arrangement.

## Decision

Unknown, expired and foreign handles share one failure. Same handle/duration/name replays original deployment without second debit; drifted payload is refused and spent handle cannot start a new order.

## Consequences

Retries are safe, handle existence is hidden, and changed declarations need a new quote.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/handlers/registry/reserved.ts:178`, `mock/handlers/registry/reserved.ts:179`, `mock/handlers/registry/reserved.ts:180`, `mock/handlers/registry/reserved.ts:181`, `mock/handlers/registry/reserved.ts:182`, `mock/handlers/registry/reserved.ts:199`, `mock/handlers/registry/reserved.ts:200`, `mock/handlers/registry/reserved.ts:206`, `mock/handlers/registry/reserved.ts:207`

```text
// POST /deployments/reserved — Track B prepaid dedicated endpoint: the
// QUOTE HANDLE names the arrangement, so the body carries no plan and no
// idempotencyKey (the handle IS the idempotency key). The same handle with
// the same duration + name REPLAYS to the original deployment without a
// second debit; the same handle with a DRIFTED payload is refused.
// Unknown, expired and other-tenant handles are ONE failure: the client
// learns nothing about a handle it does not own.
// The handle is spent: the same payload replays to the original
// deployment (NO second debit), a drifted one is refused.
```
