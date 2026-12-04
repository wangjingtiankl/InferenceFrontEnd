---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0476-cold-start-estimate-branches-and-warming-visibility.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 3f65ec8d4fe66d3bfcb7633f8c0c8b42a9c7a94b934b451c92b837423a3733b9
---

# Frontend ADR-0476: Cold-start estimate branches and warming visibility

## Context

Cold-start reads expose wait estimates rather than machine configuration and have distinct measured and derived branches.

## Decision

At or above 20 samples, publish a derived P90 and point ETA; below the floor, publish only sample count and observed min/max. Estimates are recomputed at read time, appear only in warming states, and disappear on ready or scaled-to-zero rows until a wake begins.

## Consequences

The console can render honest measured or sparse estimates without showing a card or a stale seeded ETA.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/contract-deploy.test.ts:131`, `mock/contract-deploy.test.ts:132`, `mock/contract-deploy.test.ts:140`, `mock/contract-deploy.test.ts:141`, `mock/contract-deploy.test.ts:149`, `mock/contract-deploy.test.ts:150`

```text
// The provisioning row carries the slice's P90 and a recomputed ETA that is
// in the FUTURE (updatedAt + p90Ms at read time, not a seeded past date).
// A ready row is not warming — the field is null even though the shape is
// required, so the console renders nothing.
// It is scaled_to_zero now, so the read carries null — waking is what makes
// the read publish. One gateway call flips it into cold_starting (§4.3).
```

### `mock/rows.ts:201`

```text
/**
   * gh #278 — the slice's measured cold-start window. The mock stores it as the
   * backend would: a derived P90 (+ point ETA) at/above the 20-sample floor, a
   * measured min–max interval below it. `toWireDeployment` publishes it ONLY in
   * the warming states and null elsewhere — the machine never crosses the wire,
   * only the wait.
   */
```

### `mock/seed/registry.ts:315`, `mock/seed/registry.ts:316`, `mock/seed/registry.ts:317`, `mock/seed/registry.ts:330`, `mock/seed/registry.ts:331`, `mock/seed/registry.ts:359`, `mock/seed/registry.ts:360`, `mock/seed/registry.ts:361`, `mock/seed/registry.ts:362`

```text
// gh #278 — this row's card slice sits BELOW the 20-sample floor: the read
// publishes the observed min–max interval and NO percentile, NO ETA. Waking
// it (inference → cold_starting) shows this measured branch on the detail.
// gh #278 bring-up demo — a warming row whose card slice is AT/above the
// 20-sample floor, so the read publishes the derived P90 (+ live ETA).
// gh #278 — the measured branch, pinned alongside the derived one so BOTH
// cold-start shapes are demoable without racing the 4s wake window. This
// slice is BELOW the 20-sample floor: interval + sample count, NO P90 and
// NO ETA (the console shows 「暂不给出就绪时间」).
```
