---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0145-mock-otp-codes-never-leak-into-production-typing.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 01a974229a9c5b0eb4a571b4b43dffcccabb1574f0863e3e932cb3615d492129
---

# Frontend ADR-0145: Mock OTP codes never leak into production typing

## Context

The phone-code result type in useAuth.

## Decision

Allow devCode only for the in-process mock, which has no SMS channel; the real backend never returns it.

## Consequences

Mock-only convenience cannot become an assumed production response field.

See [archived source comments](archive/source-comments/0145-mock-otp-codes-never-leak-into-production-typing.md).
