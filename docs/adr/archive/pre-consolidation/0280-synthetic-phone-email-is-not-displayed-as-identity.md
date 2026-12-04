---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0280-synthetic-phone-email-is-not-displayed-as-identity.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 5a89fd42cf2030f4282a0d617b50be40aeae631dd86e546cd7c871ae110a8f36
---

# Frontend ADR-0280: Synthetic phone email is not displayed as identity

## Context

Phone registration uses a synthetic @phone.local address shared by mock and backend auth.

## Decision

Prefer the user name, otherwise strip the synthetic domain and show the phone number.

## Consequences

The header never exposes an implementation-only email address as identity.

See [archived source comments](archive/source-comments/0280-synthetic-phone-email-is-not-displayed-as-identity.md).
