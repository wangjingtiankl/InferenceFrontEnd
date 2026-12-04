---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0364-a-quote-is-a-single-expiring-mutation.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: cf9069ef6d33182cd79ffff2c3d483aee668ed32f750c1489774e0b984ccf0f1
---

# Frontend ADR-0364: A quote is a single expiring mutation

## Context

A quote is a priced promise with its own handle and expiry, and the wizard may hold only one at a time.

## Decision

Model quoting as a mutation rather than a query cache entry.

## Consequences

Quote state has one explicit lifecycle and cannot be mistaken for indefinitely reusable server data.

See [archived source comments](archive/source-comments/0364-a-quote-is-a-single-expiring-mutation.md).
