---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0536-reserved-wallet-debit-is-strict-idempotent-attributable-and-refuses-missing-balances.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: a8489d4bd5ce5dc6d7685bcce33ebfdf22936e38586a2ef34a94322f5d05bdf2
---

# Frontend ADR-0536: Reserved wallet debit is strict, idempotent, attributable, and refuses missing balances

## Context

reserved_endpoint debit gates row creation.

## Decision

Tier price debits pooled balance before create and attributes project when present, with stable server key. Missing balance is 404, insufficient is 409; refusal changes neither balance nor ledger. Already-billed replay succeeds without debit/funds check and no zero balance is auto-created.

## Consequences

Purchases cannot be free/partial and retries are idempotent.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/handlers/registry/reservedBasis.ts:288`, `mock/handlers/registry/reservedBasis.ts:314`, `mock/handlers/registry/reservedBasis.ts:315`, `mock/handlers/registry/reservedBasis.ts:317`, `mock/handlers/registry/reservedBasis.ts:318`

```text
/** The `reserved_endpoint` ledger debit — the wallet pays the tier price, and
 *  the charge is attributed to the client project when there is one (gh #199).
 *  The key is server-derived and stable, so the same order is never billed
 *  twice.
 *
 *  STRICT DEBIT — the mirror of the backend's `debitBalance`
 *  (`contract-settlement/service.ts:828-873`): the pooled prepaid balance pays
 *  the tier price BEFORE the row lands. No balance row -> 404
 *  BALANCE_NOT_FOUND; not enough money -> 409 BALANCE_INSUFFICIENT. A refused
 *  debit leaves NO ledger row and NO change to the balance, and the caller
 *  refuses the whole purchase. The mock used to write a debit row and leave
 *  the balance untouched, which made every purchase free and hid the one
 *  refusal the console must be able to render.
 *
 *  The result is returned instead of thrown: the caller owns the HTTP answer
 *  (the mock's `fail()` envelope), and a refusal must leave no row behind. */
// A replayed order was already billed: it is not billed twice, and it is
// not refused for money either (the money already left).
// No auto-created zero balance here: the backend refuses a debit for an org
// with no balance row at all (404), and a zero balance would hide that.
```
