---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0483-seed-orchestration-and-phone-only-demo-identity.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 9a47db099e2be129b3312739c6afb1cc348a79fa29eb65e8713139a62302d06c
---

# Frontend ADR-0483: Seed orchestration and phone-only demo identity

## Context

The deterministic mock seed must keep all user-scoped demo data reachable through the only UI login path.

## Decision

Phone OTP is the UI login path; the demo phone maps to the same account as email/password seeds, while the phone-test number stays unregistered. Domain seeds run in dependency order through the shared Db. The audit ledger is seeded because its framework route is mounted; webhook CRUD has no seed. Mock rows mirror API types with type-only state imports and process-local reset semantics.

## Consequences

Notifications and other user-scoped surfaces work in mock mode without weakening the unregistered-phone test or introducing runtime coupling to src.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/rows.ts:1`, `mock/rows.ts:2`, `mock/rows.ts:3`, `mock/rows.ts:4`, `mock/rows.ts:5`, `mock/rows.ts:6`

```text
// In-memory mock database for the backend-less dev experience (VITE_MOCK=true).
// Entities mirror src/types/api.ts (which mirrors openapi.yaml). All state lives in
// process memory: `pnpm dev` restarts reset to seed(). Timers drive the deployment
// (§6.1) and training (§6.2) state machines via tick() on a 1s interval.
// State unions come from src/lib/states.ts — `import type` only, erased at
// transpile, so the mock keeps zero runtime imports from src/.
```

### `mock/seed.ts:5`, `mock/seed.ts:6`, `mock/seed.ts:7`, `mock/seed.ts:8`, `mock/seed.ts:9`, `mock/seed.ts:12`, `mock/seed.ts:44`, `mock/seed.ts:45`, `mock/seed.ts:46`, `mock/seed.ts:47`

```text
// The demo user ALSO carries a verified phone (+86 13900139000): phone OTP is
// the only UI login path (the email/password forms were removed on 2026-10-22),
// and user-scoped seeds (notifications inbox) must stay reachable through it.
// 13800138000 stays UNREGISTERED on purpose — mock/phone.test.ts uses it for
// the 404 USER_NOT_FOUND path.
// orchestrator: order matters, cross-references resolve through `db`.
// No /webhooks seed — webhook CRUD lives at /observability/sla-webhook.
// The audit ledger IS seeded (mock/seed/audit.ts): the framework's audit
// module mounts GET /audit/entries (SaasKit 2.2.0), so the console's audit
// page has a real surface to read.
```
