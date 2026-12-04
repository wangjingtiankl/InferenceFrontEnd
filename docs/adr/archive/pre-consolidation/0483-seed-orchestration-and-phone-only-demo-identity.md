---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0483-seed-orchestration-and-phone-only-demo-identity.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: e5fb3b8fb95bf81009219433970c49ed7d6902844002b3f9e3463d29ed48c900
---

# Frontend ADR-0483: Seed orchestration and phone-only demo identity

## Context

The deterministic mock seed must keep all user-scoped demo data reachable through the only UI login path.

## Decision

Phone OTP is the UI login path; the demo phone maps to the same account as email/password seeds, while the phone-test number stays unregistered. Domain seeds run in dependency order through the shared Db. The audit ledger is seeded because its framework route is mounted; webhook CRUD has no seed. Mock rows mirror API types with type-only state imports and process-local reset semantics.

## Consequences

Notifications and other user-scoped surfaces work in mock mode without weakening the unregistered-phone test or introducing runtime coupling to src.

See [archived source comments](archive/source-comments/0483-seed-orchestration-and-phone-only-demo-identity.md).
