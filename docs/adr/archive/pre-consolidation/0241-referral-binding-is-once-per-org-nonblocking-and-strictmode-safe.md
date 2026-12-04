---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0241-referral-binding-is-once-per-org-nonblocking-and-strictmode-safe.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 3fe34a397a09df70f4364d0eac5df0b8c36f10e9b5177bff60f6c24cbd108df3
---

# Frontend ADR-0241: Referral binding is once-per-org, nonblocking, and StrictMode-safe

## Context

An invite code binds on first authenticated org interaction but must never prevent signup.

## Decision

Consume the code once per org/browser, leave the latch untouched when no code exists, stay silent on transport failure, and do not cancel the idempotent attempt on unmount.

## Consequences

Signup succeeds independently, later visits can retry failures, and StrictMode cannot cancel the only in-memory attempt.

See [archived source comments](archive/source-comments/0241-referral-binding-is-once-per-org-nonblocking-and-strictmode-safe.md).
