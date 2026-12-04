---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0238-phone-otp-surfaces-are-chosen-before-verification.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 8078f91564fbccaa4352d515e92b0009ad32d25e6cd3830ce894f4ba50ba5652
---

# Frontend ADR-0238: Phone OTP surfaces are chosen before verification

## Context

The backend consumes an OTP on every login/register verification attempt.

## Decision

Select /login or /register up front from page mode rather than guessing after USER_NOT_FOUND. In mock mode expose devCode because no SMS channel exists.

## Consequences

A wrong-surface attempt cannot burn the code, and local development remains sign-in-able.

See [archived source comments](archive/source-comments/0238-phone-otp-surfaces-are-chosen-before-verification.md).
