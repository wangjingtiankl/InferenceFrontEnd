---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0098-independent-closure-flags-and-shared-runtime-constants.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 8b9f31aa0838cffb85c863e0ea92d2965c5bbb56ec6da3f1202bc2d7f86db975
---

# Frontend ADR-0098: Independent closure flags and shared runtime constants

## Context

Build-time UI closure flags, polling cadence, and upload limits are shared across many surfaces.

## Decision

Keep authentication closure and registration closure independent, treat the backend as the enforcement authority, centralize the active-org key re-export, and pin build-time flag evaluation with dynamic imports in tests.

## Consequences

Registration can close without locking out existing users, UI flags never masquerade as API security, and upload/polling behavior has one owner.

See [archived source comments](archive/source-comments/0098-independent-closure-flags-and-shared-runtime-constants.md).
