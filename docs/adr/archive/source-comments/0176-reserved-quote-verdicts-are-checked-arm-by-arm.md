---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0176-reserved-quote-verdicts-are-checked-arm-by-arm.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: d5007aba06b7dbdb9a0e60be959fc7b43c9d1de7950ae58d1f4ed54c36c53fe1
---

# Frontend ADR-0176: Reserved quote verdicts are checked arm by arm

## Context

The reserved quote schema is a four-way union over verdict and token/speech arm.

## Decision

Split the union on sellable before comparing key sets so arm-specific fields are actually checked.

## Consequences

Whole-union checks cannot silently validate only the common sellable key.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/types/wire-contract.ts:170`, `src/types/wire-contract.ts:171`, `src/types/wire-contract.ts:172`, `src/types/wire-contract.ts:264`, `src/types/wire-contract.ts:265`, `src/types/wire-contract.ts:266`

```text
// The quote's 200 schema is a FOUR-way union (two verdicts × two arms)
// discriminated on `sellable`; the generated literals (`sellable: true` /
// `sellable: false`) let Extract split the verdicts apart.
// reserved — purchase and renew share the receipt (the handle buys, the CAS
// base extends); the quote's two VERDICTS are asserted arm by arm, because a
// key set over the whole union would see the common keys only (`sellable`).
```
