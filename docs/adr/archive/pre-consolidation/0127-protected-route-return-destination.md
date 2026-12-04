---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0127-protected-route-return-destination.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 05ac368302bee3b6616a90e5404367cc170e393b8cf2b06a02c221f9fe25e134
---

# Frontend ADR-0127: Protected-route return destination

## Context

The Protected gate redirects unauthenticated users to login.

## Decision

Preserve the original path plus query through router state and the return query parameter.

## Consequences

Session expiry does not discard the user destination or dump an authenticated deep link onto the marketing home.

See [archived source comments](archive/source-comments/0127-protected-route-return-destination.md).
