---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0206-training-detail-has-one-source-for-progress.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 789475c69c0d1219bd9330c822ce360d08803ab7e8369e76f08cd30b633886b0
---

# Frontend ADR-0206: Training detail has one source for progress

## Context

The training resource defines list totals, exact detail payload, and state-count cache keys.

## Decision

Return exactly {job} from detail, read progress from observability, leave mock-only viewer siblings untyped, and keep stateTotal distinct by key shape while remaining under the jobs prefix.

## Consequences

Production wire assertions cannot be weakened by mock-only fields and per-state probes cannot collide with filtered job lists.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/lib/resources/training.ts:11`, `src/lib/resources/training.ts:30`

```text
/** GET /training/jobs/:id data payload — EXACTLY what the live wire answers: the
 *  job view and nothing else (ADR-0052 §the training face — the progress face is
 *  `GET /observability/training/:jobId`, so a progress sibling here would be a
 *  second source for one fact). The mock inlines `progress`/`progressPercent`/
 *  `status` for the detail page's raw JSON viewer; they are deliberately NOT
 *  typed, because `src/types/wire-contract.ts` asserts this type against the
 *  spec with `ExactKeys` — an invented or console-only key fails the build
 *  rather than reaching the screen as an undefined read (ADR-0076). */
/** Per-state count probe — fetches ?state=<s>&limit=1 and reads only
   *  `total`. The 'stateTotal' element keeps it distinct from
   *  jobsFiltered(state) (same state slot, different arity) while staying
   *  under the 'jobs' prefix for invalidation. */
```
