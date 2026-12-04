---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0517-training-detail-keeps-viewer-only-progress-siblings-outside-the-exact-job-projection.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 2cceb5b935b27513638d902c8c647e7252a38fc2faff706e019545ef292b9c8f
---

# Frontend ADR-0517: Training detail keeps viewer-only progress siblings outside the exact job projection

## Context

Production detail returns job only; the raw JSON viewer benefits from mock siblings.

## Decision

The mock adds viewer-only progress/status and viewer fields inside job, while jobView stays the exact allow-list. Rendered fields must not consume surplus siblings; progress remains the observability route.

## Consequences

Raw inspection works without weakening the tenant schema or leaking runner internals.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/handlers/mlops/training.ts:226`, `mock/handlers/mlops/training.ts:227`, `mock/handlers/mlops/training.ts:228`, `mock/handlers/mlops/training.ts:229`, `mock/handlers/mlops/training.ts:230`, `mock/handlers/mlops/training.ts:231`

```text
// The live route answers `{ job }` and nothing else — the progress face is
// GET /observability/training/:jobId. `progress`/`status` here are
// mock-side surplus for the console's raw JSON viewer (src/lib/resources/
// training.ts documents why no rendered field may read them); `jobView`
// stays the exact allow-list projection, so nothing internal rides in
// through this spread.
```
