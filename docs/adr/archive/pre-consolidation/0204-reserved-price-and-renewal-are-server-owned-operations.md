---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0204-reserved-price-and-renewal-are-server-owned-operations.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 91c7fa3367484f429f0ce9147e64285699a5090945e50cd4f7393a71b4fb34bf
---

# Frontend ADR-0204: Reserved price and renewal are server-owned operations

## Context

Reserved price-table and renew fetchers document their error and concurrency contracts.

## Decision

Return the bought endpoint tier table with 404 for unknown and 409 for non-prepaid rows; renew prepaid windows with observed reservedUntil as both CAS base and idempotency key.

## Consequences

The console cannot renew from a stale expiry, invent a client idempotency key, or read a price table for an ineligible deployment.

See [archived source comments](archive/source-comments/0204-reserved-price-and-renewal-are-server-owned-operations.md).
