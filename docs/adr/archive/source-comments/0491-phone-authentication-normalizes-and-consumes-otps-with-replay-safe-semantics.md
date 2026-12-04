---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0491-phone-authentication-normalizes-and-consumes-otps-with-replay-safe-semantics.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 801a47e46e45b91e117743021debb727cae0ec9206088be860217a5bab74b3d4
---

# Frontend ADR-0491: Phone authentication normalizes and consumes OTPs with replay-safe semantics

## Context

The mock mirrors module-auth without SMS.

## Decision

E.164 passes, 11-digit mainland numbers gain +86, and other values pass format checking. Expiry is 410, mismatch increments attempts and is 401, match consumes, and consumed/missing replay is INVALID_OTP; rows remain for the 60s resend interval. Unknown phone is 404 and devCode is returned.

## Consequences

Errors and resend timing match production, codes cannot be reused, and phone auth is testable without SMS.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/handlers/core/auth.ts:21`, `mock/handlers/core/auth.ts:27`, `mock/handlers/core/auth.ts:33`, `mock/handlers/core/auth.ts:34`, `mock/handlers/core/auth.ts:52`, `mock/handlers/core/auth.ts:53`, `mock/handlers/core/auth.ts:58`, `mock/handlers/core/auth.ts:133`, `mock/handlers/core/auth.ts:134`, `mock/handlers/core/auth.ts:135`, `mock/handlers/core/auth.ts:136`

```text
/** normalizePhone-lite (module-auth): E.164 passes; 11-digit mainland
 *  numbers get +86 prepended; anything else passes for the format check. */
/** Consume a stored OTP (mirrors verifyPhoneCode: expiry → 410,
 *  mismatch increments attempts → 401, match consumes → true). */
// missing = consumed (or never sent) → replay surfaces as INVALID_OTP,
// mirroring verifyPhoneCode's consumed-code branch
// Keep the row: the resend interval keys off sentAt, and a replayed code
// after consumption must answer 401 (module-auth's consumed-code branch).
/** Phone-aware user shape (module-auth returns phone/phoneVerified). */
// ── Phone OTP auth (module-auth /auth/phone/*) — mirrors the real wire:
// codes are consumed on verify, resend interval 60s, unknown phone
// login → 404 auth.USER_NOT_FOUND. Mock has no SMS channel, so send-code
// returns the code as `devCode` for dev/testability.
```
