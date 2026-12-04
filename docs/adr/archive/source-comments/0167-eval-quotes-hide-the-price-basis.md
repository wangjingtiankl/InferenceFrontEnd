---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0167-eval-quotes-hide-the-price-basis.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 48e82ea9b7a4845c10c2a0ee225d4c35bc72a2dbf2a9ebd0080330761e42caac
---

# Frontend ADR-0167: Eval quotes hide the price basis

## Context

EvalQuoteView restores nullable tier information that the generator loses beside $ref.

## Decision

Expose only the amount and claim, never card, formation, cap, or rate; preserve null for a quote stored before the claim was frozen.

## Consequences

The tenant sees what the evaluation costs and buys without receiving the platform pricing basis.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/types/api.ts:159`, `src/types/api.ts:160`, `src/types/api.ts:161`, `src/types/api.ts:164`, `src/types/api.ts:165`, `src/types/api.ts:166`, `src/types/api.ts:168`, `src/types/api.ts:169`, `src/types/api.ts:170`

```text
// A purchasable resolution tier as the tenant reads it — the CLAIM and the
// sample it needs, never the card, the cap, the fan-out or the rate they are
// priced from (#58).
// The locked price of one run as the tenant reads it: what it costs and what
// it buys (#58). The price's BASIS — card, formation, cap, rate — is the
// platform's own record and does not travel.
// Hand-refined: the generated schema drops `nullable` on a `$ref` (the
// generator cannot see the sibling keyword), so `tier`'s nullability — a quote
// stored before the claim was frozen beside the price — is restored by hand.
```
