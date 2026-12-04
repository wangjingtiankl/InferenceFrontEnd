---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0006-closed-auth-ui-flag-is-build-time-state.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 076528d42e59b6ef285e337f8c8441083abbad184a6964307a2251177851469d
---

# Frontend ADR-0006: Closed-auth UI flag is build-time state

## Context

VITE_AUTH_CLOSED controls public login and registration entry points during a closure.

## Decision

Bake the flag into the client, hide the relevant entries, render maintenance notices, and leave existing sessions alone.

## Consequences

The flag does not secure the API; changes require a rebuild and backend authorization remains authoritative.

See [archived source comments](archive/source-comments/0006-closed-auth-ui-flag-is-build-time-state.md).
