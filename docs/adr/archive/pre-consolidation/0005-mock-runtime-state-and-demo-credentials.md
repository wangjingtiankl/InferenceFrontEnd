---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0005-mock-runtime-state-and-demo-credentials.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: c9cbd1e46657f357386bc6775bd103e8034cae676df489aad9ce980c06f7cead
---

# Frontend ADR-0005: Mock runtime state and demo credentials

## Context

The in-process mock is process-local and intended to make the console usable without a backend.

## Decision

Use VITE_MOCK=true, expect state to reset on dev-server restart, and use the seeded account/key only for mock or demo work.

## Consequences

Mock mutations are not durable and demo credentials are not production credentials.

See [archived source comments](archive/source-comments/0005-mock-runtime-state-and-demo-credentials.md).
