---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0032-runtime-upstream-dns-resolution.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: c0426a24f62f4d2a91d53a862411a61a69e1874a8b6778b3819da8ac216a8a83
---

# Frontend ADR-0032: Runtime upstream DNS resolution

## Context

The backend may start after nginx or live outside the Compose network.

## Decision

Resolve upstream at request time through Docker DNS 127.0.0.11; unresolved backends yield 502 rather than nginx startup failure.

## Consequences

Startup order is decoupled, while DNS/network failures remain visible per request.

See [archived source comments](archive/source-comments/0032-runtime-upstream-dns-resolution.md).
