---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0203-reserved-refusal-codes-have-distinct-remedies.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 46b34c2c0c26bf0d9d4bf6925b93c52f29332020b2e602ec46eab10458a47ea8
---

# Frontend ADR-0203: Reserved refusal codes have distinct remedies

## Context

Reserved refusal vocabulary, legacy capacity-marker handling, and tier availability comments.

## Decision

Distinguish over-limit, no-measurement, no-capacity, and cold-start-over-budget; read the legacy capacity marker only under over_limit; never advise shrinking a valid declaration for capacity refusals; and treat unavailable as a platform decision rather than a warm-up state.

## Consequences

The panel gives each refusal the correct remedy and does not turn sold-out capacity or an exceeded cold-start budget into misleading sizing advice.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/lib/resources/reservedEndpoints.test.ts:231`, `src/lib/resources/reservedEndpoints.test.ts:232`, `src/lib/resources/reservedEndpoints.test.ts:233`, `src/lib/resources/reservedEndpoints.test.ts:234`, `src/lib/resources/reservedEndpoints.test.ts:256`, `src/lib/resources/reservedEndpoints.test.ts:261`, `src/lib/resources/reservedEndpoints.test.ts:262`, `src/lib/resources/reservedEndpoints.test.ts:263`, `src/lib/resources/reservedEndpoints.test.ts:264`

```text
// The wire has ONE over-limit code for two refusals: a declaration that is
// too big, and a declaration the platform has no room behind. The panel's
// copy follows the capacity refusal's detail — never the code alone — so a
// sold-out band is not answered with "lower your declaration".
// The capacity marker is only read on the code the platform sends it under.
// The fourth code shares the capacity AXIS with no_capacity but not its remedy:
// waiting buys back a sold-out card, it never buys back a band whose measured
// window sits over the delivery budget. So the panel must not fold it into the
// "try again later" shape, and the platform's own detail must ride along.
```

### `src/lib/resources/reservedEndpoints.ts:67`, `src/lib/resources/reservedEndpoints.ts:80`, `src/lib/resources/reservedEndpoints.ts:85`, `src/lib/resources/reservedEndpoints.ts:107`, `src/lib/resources/reservedEndpoints.ts:120`

```text
/** A tier's buyability. The platform publishes no warm-up state: every tier it
 *  priced reads `available`, and `unavailable` means the platform will not open
 *  that window (ADR-0060 retired the per-tier warm-up precondition). */
/** The LADDER-NORMALIZED numbers the platform priced — a declared 100 tok/s is
 *  sold as the 128 rung (a declared 1.5× is sold as the 2× rung). The panel
 *  shows these, not the raw input: what is displayed is what is promised. */
/** The refusal vocabulary (ADR-0052 decision 10): the declaration is too big
 *  (`over_limit`), nothing measured can back it (`no_measurement`), or the
 *  declaration is fine and the platform has no deliverable provider behind a
 *  card that fits it (`no_capacity`, gh #273). A deployment that predates the
 *  third code sends it under `over_limit` with the capacity detail, so the
 *  panel reads BOTH shapes. The FOURTH code (ADR-0088, gh #296) is the same
 *  capacity axis with a different remedy: the room exists, but the platform's
 *  own measurements say this configuration cannot come up inside the committed
 *  cold-start budget, so waiting changes nothing — and, like `no_capacity`, it
 *  is never advice to shrink a declaration the platform already accepts. */
/**
 * The verdict the panel renders for one reason (gh #74).
 *
 * `no_capacity` and `over_limit` need DIFFERENT advice: only the over-limit
 * one asks the buyer to shrink the declaration. A capacity refusal means the
 * declaration was fine and the platform was full, so shrinking it cannot buy
 * back a sold-out card — and a customer told to shrink it will do so and get
 * the same refusal back. The wire publishes the code itself; a deployment
 * that predates it rides `over_limit` and marks the verdict in the platform's
 * own machine-free detail, which was the only distinction it carried.
 */
/** What the panel SAYS a refusal means — the code, or the old wire's marker. */
```
