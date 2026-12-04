---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0337-referral-rewards-follow-deposit-gated-grant-rules.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 20479d730cca8f29b86061a9f923ffa6884d20c8f09d55c72c7ee3488ca85d5f
---

# Frontend ADR-0337: Referral rewards follow deposit-gated grant rules

## Context

The referral programme has fixed per-side credit, signup binding, a seven-day unrefunded first-top-up condition and an expiring grant ledger. Clipboard support varies by browser security context.

## Decision

Keep the reward amount in programme copy, bind the invitee at signup, describe grant credit as non-cash and lapsing, use the org id as the invite code, and report clipboard success only from the actual copy result including fallback.

## Consequences

The offer cannot imply cash or refundability, and clipboard feedback remains truthful in non-secure contexts.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/billing/ReferralCard.tsx:12`, `src/pages/billing/ReferralCard.tsx:17`, `src/pages/billing/ReferralCard.tsx:34`, `src/pages/billing/ReferralCard.tsx:37`, `src/pages/billing/ReferralCard.tsx:38`, `src/pages/billing/ReferralCard.tsx:39`

```text
/** ¥20 — the per-side referral reward (ADR-0042 decision 3). The amount is a
 *  programme constant, not a wire figure: the API reports STATE (pending /
 *  issued / voided + a count), the copy carries the price. */
/**
 * 邀请奖励 — the org's own invite link plus its referral state (ADR-0042):
 * the invitee binds at signup, and once its first top-up has sat seven days
 * without a refund both sides get ¥20 of grant credit. The same block also
 * states the first-top-up match (up to ¥50, 90-day validity) so the wallet
 * page carries the whole deposit-gated offer in one place — grant credit is
 * never cash, never refundable, and lapses.
 */
// The invite code IS this org's id — the link is all the user ever shares.
// Single clipboard entry point (unwrap.copyText) — the copied badge is set by
// the copy's actual result, so a non-secure context (no navigator.clipboard)
// falls back instead of failing silently behind the catch.
```
