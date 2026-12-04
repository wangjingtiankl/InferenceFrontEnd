---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0353-deployment-price-preview-equals-the-four-tier-purchase-bill.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: d54ab45109089efcdebba79639652818f88839c466b8d09fd6e2e1f965292c83
---

# Frontend ADR-0353: Deployment price preview equals the four-tier purchase bill

## Context

The reserved quote publishes four all-inclusive windows with availability, not a card, band or unit rate.

## Decision

Show duration, all-inclusive price and availability only, and use the selected tier price as both preview and purchase bill.

## Consequences

The customer sees one purchasable figure per window with no machine economics or preview/bill divergence.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/deployments/StepDeployConfig.tsx:33`, `src/pages/deployments/StepDeployConfig.tsx:53`, `src/pages/deployments/StepDeployConfig.tsx:82`, `src/pages/deployments/StepDeployConfig.tsx:133`

```text
// The tier the purchase would buy — its price IS the bill (preview ≡ bill).
/* ADR-0052 decision 2: what the endpoint PROMISES — the rungs the
              quote was solved for. No card, no count, no topology: the buyer
              declared usage and gets a promise, not a machine. */
/* ADR-0052: the price surface is FOUR TIERS — duration, all-inclusive
          price and whether the window can be opened right now. No card, no
          band, no unit rate anywhere near it. */
/* The price IS the tier price: one figure per tier, no unit rate and
            no card anywhere near it (preview ≡ bill — the same number the
            purchase debits). */
```
