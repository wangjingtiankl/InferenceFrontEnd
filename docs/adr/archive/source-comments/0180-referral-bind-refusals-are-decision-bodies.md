---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0180-referral-bind-refusals-are-decision-bodies.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: c4936369b3888f3d6c6bcd06d447cc9e78433a541c55588eeef2dcb91169fe06
---

# Frontend ADR-0180: Referral bind refusals are decision bodies

## Context

The acquisition resource documents deposit-gated referral binding and state reads.

## Decision

Treat the HTTP 200 bind body as the decision, including bound=false refusals and the existing-binding no-op, rather than converting refusals into 5xx errors.

## Consequences

The UI can explain a recorded referral outcome without misclassifying it as a server failure.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/lib/resources/acquisition.ts:2`, `src/lib/resources/acquisition.ts:3`, `src/lib/resources/acquisition.ts:4`, `src/lib/resources/acquisition.ts:5`, `src/lib/resources/acquisition.ts:6`, `src/lib/resources/acquisition.ts:7`, `src/lib/resources/acquisition.ts:8`

```text
// ADR-0042 deposit-gated programmes: POST /acquisition/referral-bind binds
// this org to the inviter org its invite code names (once, ever — the
// partial-unique index is the authority) and GET /acquisition/referral reads
// the org's referral state (bound inviter, own reward row, inviter earnings).
// The 200 bind body is the DECISION, not an error path: bound=false with
// reason existing is the recorded no-op, self_referral/unknown_inviter are
// recorded refusals — never a 5xx.
```
