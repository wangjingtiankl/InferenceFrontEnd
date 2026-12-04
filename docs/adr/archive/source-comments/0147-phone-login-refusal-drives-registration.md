---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0147-phone-login-refusal-drives-registration.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: dd50c07d700ed4fdce53def614e9233226d178ed8be81e19a8794dbf8cfb3761
---

# Frontend ADR-0147: Phone login refusal drives registration

## Context

useAuth.loginWithPhone documents the backend response and UI flow.

## Decision

Treat auth.USER_NOT_FOUND as the signal for the page to switch to registration, while successful login establishes the cookie and user.

## Consequences

The login and registration surfaces stay aligned with the backend phone-auth contract.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/stores/auth.ts:55`, `src/stores/auth.ts:56`, `src/stores/auth.ts:57`

```text
// /auth/phone/login answers { user } and sets the cookie;
// unregistered numbers throw ApiError('auth.USER_NOT_FOUND', 404) —
// the page switches to the register surface.
```
