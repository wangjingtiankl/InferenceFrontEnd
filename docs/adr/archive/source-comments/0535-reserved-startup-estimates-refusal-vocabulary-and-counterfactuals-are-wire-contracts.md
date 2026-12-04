---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0535-reserved-startup-estimates-refusal-vocabulary-and-counterfactuals-are-wire-contracts.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 22654c916fc56f3a97a225187f6c445c22fd200268cd310fe20d7355cda9ff17
---

# Frontend ADR-0535: Reserved startup estimates, refusal vocabulary, and counterfactuals are wire contracts

## Context

Mock exposes production shapes without becoming a sizing engine.

## Decision

Quote has first-load class/window but no ready time. Demo evidence covers raw interval, P90 and null; hub-pinned stands in for hot because no all-provider attestation. Token/speech declarations differ and arm uses field presence. Two mock refusal codes retain detail; next-rung or over-top refusal applies. Every counterfactual is re-solved, lowers the binding axis, preserves per-stream-at-concurrency, and uses measured same-model/same-arm siblings.

## Consequences

UI renders honest unknown evidence and one-click alternatives that do not immediately fail.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/handlers/registry/reservedBasis.ts:65`, `mock/handlers/registry/reservedBasis.ts:68`, `mock/handlers/registry/reservedBasis.ts:83`, `mock/handlers/registry/reservedBasis.ts:102`, `mock/handlers/registry/reservedBasis.ts:123`, `mock/handlers/registry/reservedBasis.ts:155`, `mock/handlers/registry/reservedBasis.ts:165`, `mock/handlers/registry/reservedBasis.ts:176`, `mock/handlers/registry/reservedBasis.ts:181`, `mock/handlers/registry/reservedBasis.ts:185`, `mock/handlers/registry/reservedBasis.ts:196`, `mock/handlers/registry/reservedBasis.ts:231`, `mock/handlers/registry/reservedBasis.ts:242`, `mock/handlers/registry/reservedBasis.ts:243`, `mock/handlers/registry/reservedBasis.ts:256`, `mock/handlers/registry/reservedBasis.ts:257`, `mock/handlers/registry/reservedBasis.ts:264`, `mock/handlers/registry/reservedBasis.ts:265`, `mock/handlers/registry/reservedBasis.ts:266`, `mock/handlers/registry/reservedBasis.ts:267`

```text
/** ADR-0082 decision 7 — the first load's delivery class. */
/** ADR-0082 decision 8 — the quote's band window. No `estimatedReadyAt`: a
 *  quote has no anchor instant yet. */
/** Demo evidence for the two estimate shapes (ADR-0082's measured legs):
 *  the 0.6B cold band is below the 20-sample floor, so it publishes the raw
 *  interval; the hot projection carries a P90 so the percentile branch is
 *  demoable too. */
/**
 * The quote's startup facts for one version.
 *
 * The mock has no shelf, so a hub-pinned version stands in for the hot class
 * (the real verdict is an ALL-sha attestation on every seatable provider,
 * ADR-0082 decision 3). The estimate follows the parameter band: the 0.6B
 * models demonstrate the measured interval (cold) and the P90 (hot); the 8B
 * model has no samples, so it demonstrates the honest `null` — never a
 * console-side default and never a mixed-card figure.
 */
/** The next rung up on a ladder, or null when the declaration is above the
 *  ladder's top rung (nothing can be promised for it). */
/** The token arm's declaration (ADR-0052) — usage numbers, no machine facts
 *  and no quantization knob (the platform picks the served arithmetic). */
/** The speech arm's declaration (ADR-0084) — RTF per stream and streams; no
 *  context axis exists, and the arm is the version's own fact. */
/** The arm a declaration was written for — field presence, as on the wire. */
/** A named refusal — the wire vocabulary is exactly two codes; the finer
 *  diagnosis stays in `detail`. */
/** A counterfactual the buyer can adopt as ONE CLICK. `params` is a complete
 *  re-sendable declaration; it carries no price.
 *
 *  The direction comes from the axis that bound the arrangement — a
 *  concurrency-bound declaration is answered with a lower concurrency rung
 *  (ADR-0072), because the promise is per-stream AT the declared concurrency. */
/** The mock's sellability rule — a wire-faithful stand-in, NOT a sizing
 *  engine. Two named reasons and nothing else:
 *
 *   no_measurement — nothing has been measured for this version, so the
 *                    platform cannot promise anything about it.
 *   over_limit     — the declaration asks for more than the ladders top out
 *                    at, so the platform cannot promise it.
 *
 *  The finer matcher diagnosis stays in `detail`. */
/** The counterfactuals a refusal offers. Each candidate is RE-SOLVED before
 *  it is offered, so the console never gets a button that leads to another
 *  refusal — an alternative that is still refused is dropped. */
// The speech arm's only speed counterfactual is a lower RTF rung; there
// is no context to lower.
// The promise is per-stream AT the declared concurrency, so a concurrency
// the platform never rung is answered with the rung it did measure.
// A sibling version of the SAME model that HAS been measured — the one
// counterfactual that answers "nothing measured for this checkpoint".
// The sibling must serve the SAME arm: a token version cannot take a
// speech declaration (and the reverse is a 400).
```
