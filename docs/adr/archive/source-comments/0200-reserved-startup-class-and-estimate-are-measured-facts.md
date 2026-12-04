---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0200-reserved-startup-class-and-estimate-are-measured-facts.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 85e63e6cda0dbd8e117b5757713639e86161b6aa00bc30289b809014ac1d51cf
---

# Frontend ADR-0200: Reserved startup class and estimate are measured facts

## Context

Reserved quote startup fields and tests distinguish delivery class, P90, observed interval, and null.

## Decision

Compute hot only from attested replicas across every provider that can seat the arrangement, publish a P90 at the sample floor or an observed interval below it, and never invent estimatedReadyAt.

## Consequences

The declaration step can describe first-load risk without turning an anchorless quote into a false ready-time promise.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/lib/resources/reservedEndpoints.test.ts:93`, `src/lib/resources/reservedEndpoints.test.ts:94`, `src/lib/resources/reservedEndpoints.test.ts:186`, `src/lib/resources/reservedEndpoints.test.ts:187`, `src/lib/resources/reservedEndpoints.test.ts:188`

```text
// ADR-0082 decisions 7/8 — the quote answers the first load's class and
// the version band's measured window; neither names a machine.
// The quote ships TWO estimate shapes and no anchor instant. The console
// must not blur them: a P90 is a P90, an interval is an interval, and the
// below-floor branch never gets a ready time it was not given.
```

### `src/lib/resources/reservedEndpoints.ts:143`, `src/lib/resources/reservedEndpoints.ts:150`, `src/lib/resources/reservedEndpoints.ts:203`, `src/lib/resources/reservedEndpoints.ts:212`

```text
/** ADR-0082 decision 7 — the delivery class of the FIRST load: `hot` when
 *  every weight sha of the version's pinned hub commit is an attested replica
 *  on every provider that could seat the arrangement, `cold` otherwise
 *  (including every unknown). It is a delivery property, not a machine fact:
 *  no card, count, band, TP/PP, VRAM or rate crosses the wire. */
/** ADR-0082 decision 8 — the version BAND's measured cold-start window on the
 *  quote's card slice (rolling 30 days, 20-sample floor per band).
 *
 *  TWO shapes: at/above the floor `p90Ms` is present (`provenance:'derived'`);
 *  below it only the observed `observedMinMs`–`observedMaxMs` interval is
 *  (`provenance:'measured'`). There is NO `estimatedReadyAt` — a quote has no
 *  anchor instant yet, so the declaration step never promises a ready time.
 *  `null` means the band has no samples; it is never the mixed-card figure. */
/** The wait the first load is about to cost, resolved into ONE of two shapes.
 *  Percentile when the band has enough samples; the observed interval below
 *  the floor. Neither shape carries a ready time: a quote has no anchor. */
/** The quote's estimate in display shape. `null` for no samples (or a shape
 *  with neither a percentile nor a full interval) — never a console default. */
```
