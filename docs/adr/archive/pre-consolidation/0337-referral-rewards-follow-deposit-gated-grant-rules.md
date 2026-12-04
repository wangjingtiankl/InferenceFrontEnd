---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0337-referral-rewards-follow-deposit-gated-grant-rules.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 6c56d229893c06428217fa170f5b684c26d5c69f0e8ab383950d4ef136458a63
---

# Frontend ADR-0337: Referral rewards follow deposit-gated grant rules

## Context

The referral programme has fixed per-side credit, signup binding, a seven-day unrefunded first-top-up condition and an expiring grant ledger. Clipboard support varies by browser security context.

## Decision

Keep the reward amount in programme copy, bind the invitee at signup, describe grant credit as non-cash and lapsing, use the org id as the invite code, and report clipboard success only from the actual copy result including fallback.

## Consequences

The offer cannot imply cash or refundability, and clipboard feedback remains truthful in non-secure contexts.

See [archived source comments](archive/source-comments/0337-referral-rewards-follow-deposit-gated-grant-rules.md).
