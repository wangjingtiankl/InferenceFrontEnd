---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0146-definitive-and-transient-auth-failures-differ.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 5a046ddd3cc46e3ae3ee590fc79f4d20d7f4de3730793eec77e122fc208a8873
---

# Frontend ADR-0146: Definitive and transient auth failures differ

## Context

useAuth.refresh distinguishes missing sessions, definitive 401s, and transient failures.

## Decision

Tear down tenant state on definitive session loss, preserve stored tenant keys on network or 5xx failures, and treat no session as unauthenticated rather than an error state.

## Consequences

A transient hiccup does not force users to re-paste secrets, while a revoked session still clears tenant data.

See [archived source comments](archive/source-comments/0146-definitive-and-transient-auth-failures-differ.md).
