---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0541-cold-start-estimates-duplicate-state-gates-deliberately-and-recompute-ready-time-at-read.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: d7ceaa302eff253f0198715c898cc5cf5102d270274c70fc49ea56ec3bb430ba
---

# Frontend ADR-0541: Cold-start estimates duplicate state gates deliberately and recompute ready time at read

## Context

Mock cannot reuse console runtime state set because it must stay src-decoupled.

## Decision

Local warming list mirrors backend. Estimate is non-null only in creating/provisioning/loading/cold_starting and only measured window crosses. estimatedReadyAt is updatedAt+p90 at read; below-floor has no percentile/ETA.

## Consequences

Live wake shows future ETA and duplicate state knowledge is explicit.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/handlers/util.ts:7`, `mock/handlers/util.ts:278`, `mock/handlers/util.ts:279`, `mock/handlers/util.ts:280`, `mock/handlers/util.ts:281`, `mock/handlers/util.ts:282`, `mock/handlers/util.ts:296`

```text
/** gh #278 — the states whose read carries a non-null `coldStartEstimate`. A
 *  mock-side mirror of the backend's server-side gate (the console keeps its
 *  own `COLD_START_ESTIMATE_STATES` in states.ts; the mock stays runtime
 *  decoupled from src/, so the list is duplicated deliberately here). */
// gh #278 — the wait the read publishes WHILE the row warms, null in every
// other state. The mock mirrors the backend's server-side rule with its own
// literal: states.ts is a pure leaf the mock only `import type`s from, so it
// cannot reuse the console's runtime set. The machine never crosses — only
// the slice's measured window.
/**
 * gh #278 — the wire's `coldStartEstimate` for a row: the slice's measured
 * window while it warms, `null` in every other state. `estimatedReadyAt` is the
 * backend's own `updatedAt + p90Ms` recomputed at read time, so a live wake
 * shows a future ETA rather than a seeded past one; the below-floor branch has
 * no percentile and so no ETA at all.
 */
```
