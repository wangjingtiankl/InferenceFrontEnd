---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0491-phone-authentication-normalizes-and-consumes-otps-with-replay-safe-semantics.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 09a77f2122920635fdb8fb22a921291e34613402ad92e539841f20902942f9c0
---

# Frontend ADR-0491: Phone authentication normalizes and consumes OTPs with replay-safe semantics

## Context

The mock mirrors module-auth without SMS.

## Decision

E.164 passes, 11-digit mainland numbers gain +86, and other values pass format checking. Expiry is 410, mismatch increments attempts and is 401, match consumes, and consumed/missing replay is INVALID_OTP; rows remain for the 60s resend interval. Unknown phone is 404 and devCode is returned.

## Consequences

Errors and resend timing match production, codes cannot be reused, and phone auth is testable without SMS.

See [archived source comments](archive/source-comments/0491-phone-authentication-normalizes-and-consumes-otps-with-replay-safe-semantics.md).
