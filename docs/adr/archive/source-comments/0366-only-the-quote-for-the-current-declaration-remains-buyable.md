---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0366-only-the-quote-for-the-current-declaration-remains-buyable.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: ff71cf448c0692ba11ef80a5bd380cfb4240f7197ccc4d4e882adb46668cf014
---

# Frontend ADR-0366: Only the quote for the current declaration remains buyable

## Context

The quote mutation retains the declaration it priced while the effective declaration can move on.

## Decision

Expose quote data only when its priced declaration matches the current model, version, arm and usage values.

## Consequences

A late or obsolete quote handle cannot be purchased for a different promise.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/deployments/useReservedPath.ts:194`, `src/pages/deployments/useReservedPath.ts:195`, `src/pages/deployments/useReservedPath.ts:196`

```text
// The quote that belongs to the CURRENT declaration. The mutation carries
// the declaration it priced, so a quote solved for an older declaration is
// dropped — a stale handle can never be bought.
```
