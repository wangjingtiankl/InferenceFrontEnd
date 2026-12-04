---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0318-authentication-closure-and-attribution-preserve-backend-authority.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: aee2d8a820dc03930fecce7ea376c1a2a8b8e70d79b45c2b8ec4ff216f9d65f4
---

# Frontend ADR-0318: Authentication closure and attribution preserve backend authority

## Context

The console exposes build-time auth and registration closure flags that describe backend decisions. Login and registration also carry return context and acquisition attribution into session establishment.

## Decision

VITE_AUTH_CLOSED replaces both forms with maintenance copy, while VITE_REGISTRATION_CLOSED closes only registration, keeps login usable, withdraws sign-up exits, and offers a login route from the closure notice. Protected-route login returns to state.from, and direct registration still records unknown or ref attribution once unless registration is closed.

## Consequences

The build flag must never be treated as the backend authorization mechanism, closing registration must not close login, anonymous users must not receive dead sign-up actions, and attribution must not record a conversion that cannot occur.

See [archived source comments](archive/source-comments/0318-authentication-closure-and-attribution-preserve-backend-authority.md).
