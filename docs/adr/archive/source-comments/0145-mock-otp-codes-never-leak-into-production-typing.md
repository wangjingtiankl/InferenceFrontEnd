---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0145-mock-otp-codes-never-leak-into-production-typing.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 2902b5fd74e4413c438f16a5e822686d1b0c5316837ee269e58c25df83dd412a
---

# Frontend ADR-0145: Mock OTP codes never leak into production typing

## Context

The phone-code result type in useAuth.

## Decision

Allow devCode only for the in-process mock, which has no SMS channel; the real backend never returns it.

## Consequences

Mock-only convenience cannot become an assumed production response field.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/stores/auth.ts:16`

```text
/** /auth/phone/send-code payload. `devCode` exists only in VITE_MOCK mode
 * (the mock has no real SMS channel; the real backend never returns it). */
```
