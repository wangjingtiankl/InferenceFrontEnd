---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0340-wallet-runway-uses-pooled-trailing-day-debit-burn.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 598642ee6c8def0af9f2727909ec8d79ebeb172c374be362fc31c70397c1e56a
---

# Frontend ADR-0340: Wallet runway uses pooled trailing-day debit burn

## Context

Retention guidance needs a spend-rate figure that covers every wallet consumer, not just the visible inference card.

## Decision

Calculate hours remaining from this balance ledger’s trailing-24-hour debits across inference, training, storage and eval; return no runway claim when burn is zero.

## Consequences

Runway reflects pooled spend and never turns zero observed burn into a misleading infinite number.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/billing/useWallet.ts:189`, `src/pages/billing/useWallet.ts:190`, `src/pages/billing/useWallet.ts:191`, `src/pages/billing/useWallet.ts:192`, `src/pages/billing/useWallet.ts:193`

```text
// Projected runway (frontend-contract §8.1): the balance is the spending
// cap, so the retention figure is hours-left-at-current-burn. Burn = this
// balance's own ledger debits over the trailing 24h — the only figure that
// covers inference/training/storage/eval alike. No debits in the window →
// no burn → no runway claim (an infinite runway is not a number).
```

### `src/pages/billing/WalletCard.tsx:96`

```text
/* §8.1: the low-balance warning is the retention surface — runway
                is hours-left-at-current-burn off the pooled ledger's debits
                (covers inference/training/storage/eval alike), paired with the
                top-up CTA below. No burn in the window → no runway claim. */
```
