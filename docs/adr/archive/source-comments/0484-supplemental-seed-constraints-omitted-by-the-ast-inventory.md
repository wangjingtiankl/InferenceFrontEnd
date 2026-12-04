---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0484-supplemental-seed-constraints-omitted-by-the-ast-inventory.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 4aa917933ccc40a4d1409ebbab31f12017bdb5dbad0608284d54b783f82fea4e
---

# Frontend ADR-0484: Supplemental seed constraints omitted by the AST inventory

## Context

A lexical scan found two inline comments that the TypeScript AST comment inventory does not attach to a node.

## Decision

The demo phone and email/password identity are one account so every user-scoped seed remains reachable. A training row stamped oom is non-recoverable and resume must return 409.

## Consequences

These rationales are retained even though the two source lines are outside the 805-entry inventory reconciliation.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/seed/identity.ts:23`

```text
// phone-OTP login lands on the SAME account — all seeds reachable
```

### `mock/seed/training.ts:66`

```text
// OOM → non-recoverable, resume must 409 (§6.2)
```
