---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0356-only-a-sellable-live-quote-unlocks-purchase.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 8703485f640808a96136effd006bdcf45cb9f857cd679f3f72bfdb9931912cea
---

# Frontend ADR-0356: Only a sellable live quote unlocks purchase

## Context

Quotes re-solve as the declaration changes, and refusals carry alternatives rather than a purchasable offer.

## Decision

Treat continue as navigation only, open the purchase step only with a current sellable quote, and keep refusals on the declaration step.

## Consequences

The button never requests a price or bypasses quote validity, and buyers cannot purchase a refusal.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/deployments/useDeployWizard.test.tsx:276`, `src/pages/deployments/useDeployWizard.test.tsx:277`

```text
// The live quote never moves the buyer on its own: the purchase step
// opens when the buyer asks for it.
```

### `src/pages/deployments/useDeployWizard.ts:149`, `src/pages/deployments/useDeployWizard.ts:150`, `src/pages/deployments/useDeployWizard.ts:153`

```text
// A refusal is not a quote you can buy: only a SELLABLE quote opens the
// purchase step. There is no second path to unlock.
/**
   * ADR-0052 §#51: the quote is LIVE — it re-solves on every change of the
   * declaration, so this button prices nothing. It moves the buyer to the
   * step that shows the four windows and takes the name, and it is only
   * reachable with a SELLABLE quote in hand: a refusal keeps the buyer on
   * the declaration step (there is nothing to buy yet, and the
   * counterfactuals that would sell live there).
   */
```
