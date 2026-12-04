---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0492-auth-system-probes-registration-and-refresh-preserve-their-distinct-wire-contracts.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 30ff4d20bdfcbdcca7dafc79759d0425bd4f6b36000e739a29221cab8fbffd1f
---

# Frontend ADR-0492: Auth system probes, registration, and refresh preserve their distinct wire contracts

## Context

System probes use bare objects, sign-up must leave the console usable, and apiFetch renews a guarded request after a 401.

## Decision

System probes return bare objects with no SaasKit envelope. Registration creates a personal organization and session cookie. Refresh rotates the session for exactly one guarded-request replay.

## Consequences

Probe consumers see the expected unwrapped shape, post-register navigation is authenticated, and transient expiry needs no manual retry.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/handlers/core/auth.ts:1`, `mock/handlers/core/auth.ts:64`, `mock/handlers/core/auth.ts:108`, `mock/handlers/core/auth.ts:109`, `mock/handlers/core/auth.ts:209`, `mock/handlers/core/auth.ts:210`

```text
// System probes + auth (SaasKit @saaskit/module-auth): register/login, phone
// ── System — bare objects, no envelope (matches @saaskit/core) ──
// Personal org so the console is immediately usable after sign-up; register
// also establishes the session (module-auth sets the cookie on register).
// Reactive session renewal: apiFetch replays a 401'd guarded request once
// after this rotates the cookie (frontend-contract §2.1 semantics).
```
