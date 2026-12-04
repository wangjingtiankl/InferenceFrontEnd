---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0032-runtime-upstream-dns-resolution.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 20e5b429bc878e1de5da52f819709054ecb9c68e9215b8d6b85ba1ed230044c4
---

# Frontend ADR-0032: Runtime upstream DNS resolution

## Context

The backend may start after nginx or live outside the Compose network.

## Decision

Resolve upstream at request time through Docker DNS 127.0.0.11; unresolved backends yield 502 rather than nginx startup failure.

## Consequences

Startup order is decoupled, while DNS/network failures remain visible per request.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `nginx.conf:7`, `nginx.conf:8`, `nginx.conf:9`

```text
# Resolve upstream at request time, not startup: the backend may start later or
# live outside this compose network entirely. Unresolvable → 502, not an nginx
# emerg exit. 127.0.0.11 is Docker's embedded DNS.
```
