---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0505-grant-credit-remains-separate-from-paid-balance-and-has-no-expiry-field.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: f8b8df1cd565e552d12e24ed9abc715f613d3c46d5e8f2ca17c5308138299b4e
---

# Frontend ADR-0505: Grant credit remains separate from paid balance and has no expiry field

## Context

Grant and paid prepaid balance are distinct facts.

## Decision

grantCents is a sibling figure, never blended into paid balance, and no expiry is published.

## Consequences

The console cannot misstate paid funds or invent expiry policy.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/handlers/mlops/contracts.ts:114`, `mock/handlers/mlops/contracts.ts:115`, `mock/handlers/mlops/contracts.ts:116`

```text
// grantCents rides beside the paid balance as its OWN figure (ADR-0037
// decision 6) — the console never blends the two, and the wire carries no
// grant expiry date.
```
