---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0532-reserved-purchase-handles-are-opaque-tenant-safe-replay-safe-and-drift-safe.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 04ae55c37c6da11c2bdd05e53d618b81ac3ec4308ccaa606a29d206d5bf2b03a
---

# Frontend ADR-0532: Reserved purchase handles are opaque, tenant-safe, replay-safe, and drift-safe

## Context

Handle is purchase idempotency key and names the frozen arrangement.

## Decision

Unknown, expired and foreign handles share one failure. Same handle/duration/name replays original deployment without second debit; drifted payload is refused and spent handle cannot start a new order.

## Consequences

Retries are safe, handle existence is hidden, and changed declarations need a new quote.

See [archived source comments](archive/source-comments/0532-reserved-purchase-handles-are-opaque-tenant-safe-replay-safe-and-drift-safe.md).
