---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0513-training-tenant-projections-are-explicit-allow-lists-with-derived-resume-budget.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: bf998b3f32a2a4937d9e961aa18f90727d4a2f60629af7007bf73e649de64f5c
---

# Frontend ADR-0513: Training tenant projections are explicit allow-lists with derived resume budget

## Context

Training rows contain runner and machine facts that must stay internal.

## Decision

The tenant declares the job and platform the machine. Job/spec views are allow-lists: oom, progressStep, stateChangedAt, framework and maxSteps stay internal; absent outputTarget is omitted. resumeCount becomes derived count/limit/resumedFrom using the resume route’s cap. No eviction path exists, so resumedFrom is null.

## Consequences

New row fields cannot leak and UI/server share resume budget without fabricated lineage.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/handlers/mlops/training.ts:12`, `mock/handlers/mlops/training.ts:13`, `mock/handlers/mlops/training.ts:14`, `mock/handlers/mlops/training.ts:16`, `mock/handlers/mlops/training.ts:17`, `mock/handlers/mlops/training.ts:18`, `mock/handlers/mlops/training.ts:19`, `mock/handlers/mlops/training.ts:20`, `mock/handlers/mlops/training.ts:21`, `mock/handlers/mlops/training.ts:22`, `mock/handlers/mlops/training.ts:23`, `mock/handlers/mlops/training.ts:43`, `mock/handlers/mlops/training.ts:71`, `mock/handlers/mlops/training.ts:72`, `mock/handlers/mlops/training.ts:73`

```text
// ADR-0052 §the training face: the tenant declares the JOB, the platform
// declares the MACHINE. The row keeps the card (the mock meters the job against
// it); the wire never names it.
// The mirror of the backend's `trainingJobView` — an EXPLICIT ALLOW-LIST, not a
// rest-spread deny-list: the row also carries `oom`, `progressStep`,
// `stateChangedAt` and `spec.framework`/`spec.maxSteps`, and the next internal
// key added to the row must not ride out by default. The resume bookkeeping
// (`resumeCount`) leaves as the DERIVED `resume` block — the same pair the
// resume route admits against — because the tenant spends that budget and the
// console shows it (frontend-contract: a UI claim needs a wire keeper, ADR-0076).
// mirrors the backend's config.maxAutoResumes (frozen §4.5)
/** The tenant's spec — the backend's `trainingSpecView` fields the mock holds a
 *  fact for. The row's `spec.framework`/`spec.maxSteps` are runner bookkeeping
 *  and stay inside the row; `outputTarget` has no mock-side source, so nothing
 *  is invented for it. */
// The mock has no eviction-continuation path, so no job here is a
// continuation; the backend fills this from the stored
// `spec.resumedFromJobId` (internal) and publishes it as a derived field.
```
