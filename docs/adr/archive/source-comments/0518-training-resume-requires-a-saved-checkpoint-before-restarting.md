---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0518-training-resume-requires-a-saved-checkpoint-before-restarting.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: dbe8dbe14ee763d6360025aa41234852c1058471b1930c18230d0c5b4d64ffb5
---

# Frontend ADR-0518: Training resume requires a saved checkpoint before restarting

## Context

A failed job resumes only from persisted progress.

## Decision

progressStep stands in for a checkpoint row. No progress returns 404 CHECKPOINT_NOT_FOUND before resumeCount/state changes; remaining order mirrors autoResume.

## Consequences

Pre-save failures are not retryable and bookkeeping stays deterministic.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/handlers/mlops/training.ts:277`, `mock/handlers/mlops/training.ts:278`, `mock/handlers/mlops/training.ts:279`, `mock/handlers/mlops/training.ts:280`

```text
// The resume comes back to a SAVED checkpoint; a job that failed before
// its first save has nothing to come back to (404, not a retryable fault).
// The mock's saved progress is `progressStep`, its stand-in for a
// checkpoint row. The order mirrors the backend's `autoResume` (edge-launch.ts:926-947)
```
