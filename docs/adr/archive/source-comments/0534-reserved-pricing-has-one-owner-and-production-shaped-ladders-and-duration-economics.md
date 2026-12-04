---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0534-reserved-pricing-has-one-owner-and-production-shaped-ladders-and-duration-economics.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: af732d7765a27901af7619da50bc4645dd830e8951cc3d93f2bbaae731eea796
---

# Frontend ADR-0534: Reserved pricing has one owner and production-shaped ladders and duration economics

## Context

Menu, quote, purchase and renewal must price the same promise.

## Decision

One function prices rungs/duration so preview equals bill. Token and speech arms use powers-of-two round-up ladders; speech has no context and family selects arm. Duration multipliers decay while total grows approximately linearly. Base rate is mock-owned, handles last 30 minutes single-use, and renewal reads bought quote price.

## Consequences

Surfaces stay financially consistent without machine pricing.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/handlers/registry/reservedBasis.ts:1`, `mock/handlers/registry/reservedBasis.ts:2`, `mock/handlers/registry/reservedBasis.ts:4`, `mock/handlers/registry/reservedBasis.ts:5`, `mock/handlers/registry/reservedBasis.ts:6`, `mock/handlers/registry/reservedBasis.ts:19`, `mock/handlers/registry/reservedBasis.ts:25`, `mock/handlers/registry/reservedBasis.ts:29`, `mock/handlers/registry/reservedBasis.ts:39`, `mock/handlers/registry/reservedBasis.ts:54`, `mock/handlers/registry/reservedBasis.ts:62`, `mock/handlers/registry/reservedBasis.ts:130`, `mock/handlers/registry/reservedBasis.ts:147`

```text
// The reserved endpoint BASIS (ADR-0052 / #47) — the rungs the platform
// sells, the price of one promise, and the wallet movement that pays it.
// ONE owner for the money: the menu, the quote, the purchase and the renewal
// all read these rungs and this one price function, so preview ≡ bill holds
// inside the mock too (ADR-0052 decision 12). Nothing here knows a machine.
/** The ladders the platform prices — powers of two, and the platform sells
 *  the NEXT rung up: a declared 100 tok/s is sold as the 128 rung. */
/** The SPEECH arm's speed ladder (ADR-0084 decision 1): RTF multiples, 1× =
 *  realtime, doubling to 8×. No context ladder exists on this arm. */
/** The detected families the speech arm serves (the backend's own set). The
 *  ARM is the version's fact, not the request's (ADR-0084). */
/** The window a tier buys (seconds) and the duration multiplier over the base
 *  rate — the SAME shape the platform prices with
 *  (F:/InferenceAndTrain/src/modules/deployment-lifecycle/service.ts:669-677,
 *  766-776): the package is all-inclusive, so the unit multiplier DECAYS with
 *  the window and the TOTAL price grows ~linearly with it. A quarter is ~57×
 *  a day, not 6× — the earlier mock factors (1 / 1.6 / 2.8 / 6) had the shape
 *  backwards, so every price a developer read in dev taught the wrong
 *  economics ("a longer commitment is nearly free"). */
/** The mock's ONE price function (ADR-0052 decision 12 — preview ≡ bill). It
 *  prices the PROMISE (the three ladder rungs) and the window; it never
 *  prices a machine. The unit is one "promise weight" — the smallest rung on
 *  each ladder, once. The BASE RATE is the mock's own (the platform's rate is
 *  per card-second, and the mock never names a card) — but the shape around
 *  it is the platform's. */
/** The handle's window: 30 minutes, single use. */
/** The price of one window for one promise (CNY cents) — base rate × window
 *  length × the duration multiplier, the platform's own shape. The weight is
 *  the promise in the arm's own rungs: tokens/s × context × streams, or the
 *  RTF multiple × streams (ADR-0084) — one owner for both arms. */
/** The tier price of a BOUGHT row — read from the quote it was bought from,
 *  so the renewal preview ≡ the renewal debit. */
```
