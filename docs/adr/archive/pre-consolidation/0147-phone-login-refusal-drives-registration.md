---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0147-phone-login-refusal-drives-registration.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: c2edac94ce88ec9e57b498070201960f05ece00140b7be536558b559e61702eb
---

# Frontend ADR-0147: Phone login refusal drives registration

## Context

useAuth.loginWithPhone documents the backend response and UI flow.

## Decision

Treat auth.USER_NOT_FOUND as the signal for the page to switch to registration, while successful login establishes the cookie and user.

## Consequences

The login and registration surfaces stay aligned with the backend phone-auth contract.

See [archived source comments](archive/source-comments/0147-phone-login-refusal-drives-registration.md).
