---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0241-referral-binding-is-once-per-org-nonblocking-and-strictmode-safe.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: bda2204318432a876cb94850eb94de2aebfa62eb16be7877933c5309894c12d2
---

# Frontend ADR-0241: Referral binding is once-per-org, nonblocking, and StrictMode-safe

## Context

An invite code binds on first authenticated org interaction but must never prevent signup.

## Decision

Consume the code once per org/browser, leave the latch untouched when no code exists, stay silent on transport failure, and do not cancel the idempotent attempt on unmount.

## Consequences

Signup succeeds independently, later visits can retry failures, and StrictMode cannot cancel the only in-memory attempt.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/ReferralBind.tsx:17`, `src/components/ReferralBind.tsx:49`, `src/components/ReferralBind.tsx:60`, `src/components/ReferralBind.tsx:61`

```text
/**
 * Binds the org's pending referral code once, on the org's first
 * authenticated interaction after an invite link landed (ADR-0042 decision
 * 3 — the invite code is the inviter's org id). Renders nothing and blocks
 * nothing: it fires only when a `?ref=` code is pending, exactly once per
 * org per browser, and is fully silent on transport failure — signup
 * success never depends on it, and a refusal is a 200 decision that maps
 * to a calm notice, never an error.
 *
 * An org with no pending code does NOT consume the latch: a user who signs
 * up unattributed and later clicks an invite link should still bind. The
 * attempt is deliberately NOT cancelled on unmount: it owns no component
 * state, its completion is idempotent (one localStorage marker + one
 * toast), and a StrictMode double-mount would otherwise cancel the only
 * attempt the in-memory latch allows — losing the notice and the marker.
 */
// Any definitive answer closes the org — a retry or refresh stays silent.
// Transport failure: stay silent (no dialog, no error screen) and leave
// the org unbound so a later visit can retry with the same code.
```
