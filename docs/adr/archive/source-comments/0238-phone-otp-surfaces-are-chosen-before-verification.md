---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0238-phone-otp-surfaces-are-chosen-before-verification.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: d3de5f7fac89ac85a541333f787f51dcf0b071247941c6e622102d3dfd3ab2f0
---

# Frontend ADR-0238: Phone OTP surfaces are chosen before verification

## Context

The backend consumes an OTP on every login/register verification attempt.

## Decision

Select /login or /register up front from page mode rather than guessing after USER_NOT_FOUND. In mock mode expose devCode because no SMS channel exists.

## Consequences

A wrong-surface attempt cannot burn the code, and local development remains sign-in-able.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/PhoneAuthForm.tsx:9`

```text
/**
 * Shared SMS-OTP form behind /login (mode="login") and /register
 * (mode="register"). Wire: POST /auth/phone/send-code → POST
 * /auth/phone/login|register — the backend consumes the OTP on every
 * verify, so a wrong-surface attempt burns the code; the two pages pick
 * the right surface up front instead of guessing (see frontend-contract
 * §2.1 and the USER_NOT_FOUND handling in error-taxonomy). In VITE_MOCK mode
 * send-code returns `devCode` (the mock has no SMS channel) and the form
 * surfaces it for dev runs.
 */
```
