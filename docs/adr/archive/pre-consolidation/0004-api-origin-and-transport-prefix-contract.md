---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0004-api-origin-and-transport-prefix-contract.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: dee472ab12a4134f7aee0f0a888f377b2a6254659466dc9c9ee869436d304a2c
---

# Frontend ADR-0004: API origin and transport prefix contract

## Context

The frontend transport appends /api itself, so configuration must contain only an origin or base prefix.

## Decision

Use an empty VITE_API_BASE for same-origin proxying; a separate API origin requires credentialed CORS.

## Consequences

Including /api doubles the path; split origins must keep cookie credentials and CORS aligned.

See [archived source comments](archive/source-comments/0004-api-origin-and-transport-prefix-contract.md).
