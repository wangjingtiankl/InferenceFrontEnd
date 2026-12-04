---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0485-referral-binding-is-an-idempotent-non-monetary-acquisition-decision.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: b27213c98596e71c421c261e1ea273c522904c086960398fdfbf44511eb0089b
---

# Frontend ADR-0485: Referral binding is an idempotent non-monetary acquisition decision

## Context

Acquisition exposes referral binding after the launch grant was retired; the mock has no top-up or reward-aging flow.

## Decision

Binding records one invitee-to-inviter edge, moves no money, and returns refusals as HTTP 200 decisions. Existing binding is idempotent success; reward stays null because no top-up can advance it.

## Consequences

Signup remains usable, duplicate binding is safe, and no payable mock reward is implied.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/handlers/acquisition.ts:1`, `mock/handlers/acquisition.ts:2`, `mock/handlers/acquisition.ts:3`, `mock/handlers/acquisition.ts:4`, `mock/handlers/acquisition.ts:5`, `mock/handlers/acquisition.ts:6`, `mock/handlers/acquisition.ts:7`, `mock/handlers/acquisition.ts:8`, `mock/handlers/acquisition.ts:9`, `mock/handlers/acquisition.ts:36`, `mock/handlers/acquisition.ts:68`, `mock/handlers/acquisition.ts:69`, `mock/handlers/acquisition.ts:70`

```text
// Acquisition surfaces (/acquisition) — mirrors src/modules/auth-policy +
// billing-reconcile in F:/InferenceAndTrain (ADR-0042). The launch grant is
// retired: binding a referral code is now the only acquisition action here —
// it moves NO money, it writes the once-ever invitee→inviter edge that the
// backend's referral_rewards aging rows hang off (¥20 a side, released seven
// days after the invitee's first top-up settles without a refund). A refusal
// is a 200 decision with a `reason` — never a 5xx, so the signup CTA keeps
// working. The mock has no top-up flow, so reward rows never advance past
// what callers see in GET /acquisition/referral (reward stays null).
// Idempotent no-op — NOT a refusal (this org already answered).
// The mock has no top-up flow, so the invitee reward row never opens —
// it stays null. inviterRewardCount counts issued 'referral' grants
// addressed to this org (one per distinct invitee that aged out).
```
