---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0204-reserved-price-and-renewal-are-server-owned-operations.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: dc66034518a50232409d871f5183dbeb7ad97f723a8f8c4802f06cb9e4637aa3
---

# Frontend ADR-0204: Reserved price and renewal are server-owned operations

## Context

Reserved price-table and renew fetchers document their error and concurrency contracts.

## Decision

Return the bought endpoint tier table with 404 for unknown and 409 for non-prepaid rows; renew prepaid windows with observed reservedUntil as both CAS base and idempotency key.

## Consequences

The console cannot renew from a stale expiry, invent a client idempotency key, or read a price table for an ineligible deployment.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/lib/resources/reservedEndpoints.ts:350`, `src/lib/resources/reservedEndpoints.ts:357`

```text
/** GET /deployments/:id/reserved-price — the tier table of a bought endpoint.
 *  404 when the deployment is unknown, 409 when it is not a prepaid reserved
 *  endpoint. */
/** POST /deployments/:id/renew — buy the next window for a bought endpoint.
 *  on top of max(now, current expiry); prepaid rows only. CAS: the caller must
 *  pass the `reservedUntil` it observed — a stale value answers 409 (refetch).
 *  The CAS base IS the idempotency key, so no client key is sent. */
```
