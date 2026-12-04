---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0191-deployment-lifecycle-keeps-reserved-and-metered-boundaries-explicit.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 487576c02d9081788f1e100ed3574c8c6e03598f2351c740c346303da817868d
---

# Frontend ADR-0191: Deployment lifecycle keeps reserved and metered boundaries explicit

## Context

The deployment resource covers list keys, release, reserved menus, eligibility, failure, start, and deletion.

## Decision

Use distinct state-count keys, key reserved menus by model version, gate operator-only billing surfaces on metered eligibility, retain durable failure facts, avoid a second start after reserved purchase, and state rather than compute server-owned refund rules.

## Consequences

Cache entries cannot collide, tenants cannot see unavailable operator actions, and reserved purchase remains a single bring-up request.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/lib/resources/deployments.ts:20`, `src/lib/resources/deployments.ts:28`, `src/lib/resources/deployments.ts:45`, `src/lib/resources/deployments.ts:46`, `src/lib/resources/deployments.ts:47`, `src/lib/resources/deployments.ts:62`, `src/lib/resources/deployments.ts:63`, `src/lib/resources/deployments.ts:64`, `src/lib/resources/deployments.ts:65`, `src/lib/resources/deployments.ts:82`, `src/lib/resources/deployments.ts:83`, `src/lib/resources/deployments.ts:88`, `src/lib/resources/deployments.ts:89`, `src/lib/resources/deployments.ts:90`, `src/lib/resources/deployments.ts:99`

```text
/** DELETE /deployments/:id — the release verdict (gh #79: the console had no way
 *  to ask for it). The row answers `failed`; nothing is restored afterwards. */
/** Per-state count probe — fetches ?state=<s>&limit=1 and reads only
   *  `total`. The 'stateTotal' element keeps it distinct from the list key
   *  (same prefix, different arity — no same-key cache collision) while
   *  staying UNDER the 'list' prefix so one invalidation refreshes both. */
// The RESERVED menu (ADR-0052 §#51) — what the platform can back for one
// model version. Keyed by the version it describes: another version is
// another menu, and the menu is what the declaration is drawn from.
// GET /deployments/metered-eligibility — the ADR-0041 roster read. The
// console's deploy path is reserved-only (no metered create), so this gates
// the BILLING surface: the card-hour price rows stay hidden for non-operators
// instead of advertising a rate the tenant cannot buy.
// GET /deployments/:id/failure — a bare durable fact, with no wrapper key. Its
// code/message survive the row's hard-delete; the log tail is never returned.
// PATCH {action:'start'} — explicit bring-up: provisioning→loading→ready.
// The serverless deploy path uses it; the reserved purchase does NOT (the
// purchase starts the endpoint itself — 付款即启动).
// DELETE /deployments/:id → { deleted: true } — 释放端点。The endpoint stops
```
