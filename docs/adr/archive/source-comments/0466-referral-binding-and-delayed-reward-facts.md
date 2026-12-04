---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0466-referral-binding-and-delayed-reward-facts.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 202f374c58ec5621c4ae2d9d917490f005fe34b89f5c9d9231cf19dc3f7a221a
---

# Frontend ADR-0466: Referral binding and delayed reward facts

## Context

Referral tests cover binding, idempotency, self-referral setup, and the boundary before any money moves.

## Decision

A binding is a once-ever invitee-to-inviter fact keyed by the inviter org UUID. It issues no money. Reward rows depend on a settled first top-up aging without refund; the mock has no top-up flow, so the test stops at the binding fact.

## Consequences

No grant appears early, repeated binding is a no-op, and self-referral can be tested without mutating the demo org.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/contract-acquisition.test.ts:31`, `mock/contract-acquisition.test.ts:34`, `mock/contract-acquisition.test.ts:43`, `mock/contract-acquisition.test.ts:44`, `mock/contract-acquisition.test.ts:53`, `mock/contract-acquisition.test.ts:54`, `mock/contract-acquisition.test.ts:55`, `mock/contract-acquisition.test.ts:56`, `mock/contract-acquisition.test.ts:57`, `mock/contract-acquisition.test.ts:58`

```text
// Binding moves no money — the grant ledger stays empty until a top-up.
// Idempotent: the second call is the recorded no-op, still a 200 decision.
// GET /acquisition/referral reports the bound inviter; the mock has no
// top-up flow so the invitee reward row never opens.
// A self-referral needs the caller's OWN org id as the code, and the code
// is validated as a uuid (an org id IS a uuid on this wire — the guard's
// shape admission, mock/handlers/util.ts). Rather than point the demo org
// at itself and mutate its referral row, seed a second org the demo user
// BELONGS to (the org guard 403s an org it does not, exactly like the
// backend) and let that one refer to itself.
```

### `mock/rows.ts:491`, `mock/rows.ts:492`, `mock/rows.ts:493`, `mock/rows.ts:494`, `mock/rows.ts:495`, `mock/rows.ts:496`, `mock/rows.ts:497`, `mock/rows.ts:498`, `mock/rows.ts:510`, `mock/rows.ts:511`, `mock/rows.ts:512`, `mock/rows.ts:513`

```text
// org_credit_grants mirror (ADR-0037, narrowed by ADR-0042) — the platform
// GRANT ledger, deliberately separate from contract_balances: a grant is
// never refundable, never invoiced, drawn before the paid pool, and it
// lapses. Deposit-gated only now: `first-topup` (1:1 match, ¥50 cap) lands
// on the first confirmed top-up and `referral` (¥20 a side) lands after the
// invitee's top-up ages seven days without a refund — no unconditional
// launch grant exists anymore. `sourceOrgId` names the counterparty on a
// referral grant (the invitee on the inviter's row and vice versa).
// referral_bindings mirror (ADR-0042 decision 3) — the once-ever invitee→
// inviter edge. The invite code is the inviter's org id; a binding issues
// NO money — it is the fact the referral reward rows hang off once the
// invitee's first top-up settles and ages seven refund-free days.
```

### `mock/seed/identity.ts:34`, `mock/seed/identity.ts:35`, `mock/seed/identity.ts:36`, `mock/seed/identity.ts:37`

```text
// A phantom inviter org — the referral code IS the inviter's org id
// (ADR-0042), validated as a uuid by referral-bind, like every org id on this
// wire. Demo flow: open /?ref=<this id> signed out, sign in, watch the bind
// toast.
```
