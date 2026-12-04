---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0146-definitive-and-transient-auth-failures-differ.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 74bf79a0f930a4ce04d60cb7e1fb074c7d4b105886f59694fee830ec306b7d76
---

# Frontend ADR-0146: Definitive and transient auth failures differ

## Context

useAuth.refresh distinguishes missing sessions, definitive 401s, and transient failures.

## Decision

Tear down tenant state on definitive session loss, preserve stored tenant keys on network or 5xx failures, and treat no session as unauthenticated rather than an error state.

## Consequences

A transient hiccup does not force users to re-paste secrets, while a revoked session still clears tenant data.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/stores/auth.ts:38`, `src/stores/auth.ts:39`, `src/stores/auth.ts:40`

```text
// 401 = definitive session loss → wipe tenant state; transient errors
// (network/5xx) keep stored keys so a hiccup doesn't force re-paste.
// No session = unauthenticated, not an error state.
```
