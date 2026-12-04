---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0007-registration-closure-is-backend-authoritative.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: ccfcb863169dd503c714f2cf1450fa4443ea263f2e4f49cb350d121a5d21a99f
---

# Frontend ADR-0007: Registration closure is backend-authoritative

## Context

The console can describe a registration closure but cannot enforce it.

## Decision

VITE_REGISTRATION_CLOSED hides registration UI while AUTH_REGISTRATION_OPEN=false remains the backend authority returning 403 auth.REGISTRATION_CLOSED.

## Consequences

A stale client flag cannot reopen the backend; changing the UI flag requires a new build.

See [archived source comments](archive/source-comments/0007-registration-closure-is-backend-authoritative.md).
