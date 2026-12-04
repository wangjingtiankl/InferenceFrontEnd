---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0093-mock-demo-key-injection-is-mock-only.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 068de9089c55409d7389eb7e29a1dd25948ff9521fba80e4e4a4f187dd1fd3ef
---

# Frontend ADR-0093: Mock demo-key injection is mock-only

## Context

A first mock Playground run otherwise uses a key invalidated by mock restart.

## Decision

Inject the seeded demo key only when VITE_MOCK=true and inject empty for a real backend.

## Consequences

Mock use is frictionless without shipping a demo credential to production.

See [archived source comments](archive/source-comments/0093-mock-demo-key-injection-is-mock-only.md).
