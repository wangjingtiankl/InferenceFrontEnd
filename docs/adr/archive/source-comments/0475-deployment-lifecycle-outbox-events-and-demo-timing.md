---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0475-deployment-lifecycle-outbox-events-and-demo-timing.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 0c1f946707cc2fbfadea694238ead0d1012533e5a20cb0d2d439cd3fa5a1717e
---

# Frontend ADR-0475: Deployment lifecycle outbox events and demo timing

## Context

The mock compresses lifecycle timing while preserving event payload and durability semantics.

## Decision

Pure tick functions advance dwell-based states. Ready events carry endpoint causes and failures carry error causes; only persisted outbox event kinds reach timelines, never transient states. Warm-pool startup completes inside Retry-After, ready fixtures use recent transition timestamps, idle drain is compressed for repeatable demos, eval dwell exceeds one polling interval, validation fills missing detection, and durable failure facts outlive deleted deployment rows.

## Consequences

The demo remains observable without waiting production durations, while timeline and deletion behavior match the backend contract; mock durations are not backend SLAs.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/contract-deploy.test.ts:44`

```text
// The created row is pollable and carries the ADR-0041 billing surface.
```

### `mock/db.ts:15`, `mock/db.ts:16`, `mock/db.ts:17`, `mock/db.ts:18`, `mock/db.ts:22`, `mock/db.ts:23`, `mock/db.ts:26`

```text
// State-machine dwell times (ms) — compressed vs prod (30-120s) so the whole
// lifecycle is observable in a demo without waiting minutes. coldStartMs is
// deliberately SHORTER than the advertised Retry-After (5s) so a tick at 1s
// granularity always flips the deployment to ready before the client retries.
// cold_starting → ready (warm-pool fast path, < Retry-After: 5)
// ready → idle after 10min (prod: idleTimeoutSeconds) — long enough for a demo session
// §6.3: queued → running → completed; ~11s so a 3s poll sees all states
```

### `mock/machines.ts:1`, `mock/machines.ts:2`, `mock/machines.ts:3`, `mock/machines.ts:20`, `mock/machines.ts:21`, `mock/machines.ts:28`, `mock/machines.ts:29`, `mock/machines.ts:38`, `mock/machines.ts:39`, `mock/machines.ts:50`, `mock/machines.ts:51`, `mock/machines.ts:52`, `mock/machines.ts:53`, `mock/machines.ts:67`, `mock/machines.ts:68`, `mock/machines.ts:339`, `mock/machines.ts:340`

```text
// Deployment (§6.1), training (§6.2) and eval (§6.3) state machines as pure tick
// functions. tick(db, now) advances every entity whose dwell time elapsed; called
// on a 1s interval by the middleware and directly by tests with a synthetic clock.
// endpointUrl set before the transition so the `.ready` timeline event
// carries it as cause (mirror of the real event payload's `endpoint`).
// Warm-pool fast path: reattach + load completes within the Retry-After
// window so the Playground's single automatic retry succeeds.
// prod: 30s drain after idleTimeout; compressed so the cold-start demo
// repeats (~2min after going idle, a warm deployment scales back to zero).
// States whose transition emits a `deployments.deployment.*` outbox event in
// the real backend (module layer). Transient states (provisioning/loading/
// cold_starting/scaling_down) never produce rows — the timeline reads only
// what the outbox persisted.
// Cause mirror: ready → endpoint payload, failed → error text (the real
// route derives these in timelineEventCause).
// model-detection completes during validation: fill detectionResult if the
// version reaches `available` without one (model-detection 5-level fallback).
```

### `mock/rows.ts:98`, `mock/rows.ts:99`, `mock/rows.ts:100`, `mock/rows.ts:101`, `mock/rows.ts:184`, `mock/rows.ts:209`, `mock/rows.ts:621`

```text
// Persisted lifecycle event — mirrors the core_outbox_events rows the real
// timeline route reads (kind = `deployments.deployment.*`, cause = the derived
// human-readable detail). Only emitted kinds land here (created/ready/idle/
// scaled_to_zero/failed/deleted), never the transient state names.
/** Billing surface (ADR-0041): 'metered' | 'internal' | 'prepaid' — required
   *  on every wire row (backend deploymentSchema). */
/** Mirrors deployments.failure_* — absent entirely when the row carries none. */
/** Durable failure facts outlive the deployment row after DELETE (gh #303). */
```

### `mock/seed/registry.ts:290`, `mock/seed/registry.ts:420`, `mock/seed/registry.ts:421`

```text
// freshly ready — stays streamable for the demo session (idleAfterMs window)
// ADR-0045 dead-link terminal failure — the hub version's ModelScope repo
// is gone; the detail page renders the remediation copy, never a retry.
```
