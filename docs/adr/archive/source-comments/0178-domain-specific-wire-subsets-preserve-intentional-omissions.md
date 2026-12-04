---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0178-domain-specific-wire-subsets-preserve-intentional-omissions.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 21079286baee0c4a3f57c0c934c3a88016965c52491db1151ad2b1069cd40b47
---

# Frontend ADR-0178: Domain-specific wire subsets preserve intentional omissions

## Context

Project, balance, audit, and notification assertions in src/types/wire-contract.ts.

## Decision

Allow project total to be ignored, keep retired balance debt fields spec-only, preserve nullable balance rows, expose cursor-dependent audit totals, and compare notification count payloads after envelope peeling.

## Consequences

Additive or retired fields do not break the build, while each domain-specific wire invariant remains pinned.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/types/wire-contract.ts:290`, `src/types/wire-contract.ts:300`, `src/types/wire-contract.ts:301`, `src/types/wire-contract.ts:302`, `src/types/wire-contract.ts:322`, `src/types/wire-contract.ts:325`, `src/types/wire-contract.ts:326`

```text
// projects — the list answers `total` too; the console reads the rows only.
// contracts + balances — GET /balances has ONE console wrapper (the wallet
// face reads the same answer): the grant remainder and the retired debt figure
// are spec-only keys, and the row itself may be null until the first credit.
// audit — `total` counts the rows that still satisfy the cursor.
// notifications — the routes answer the SaasKit envelope; the console sees
// the `data` payload (read-all and archive answer a COUNT).
```
