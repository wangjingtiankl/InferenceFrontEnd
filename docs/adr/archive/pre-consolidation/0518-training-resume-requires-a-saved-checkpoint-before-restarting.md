---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0518-training-resume-requires-a-saved-checkpoint-before-restarting.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: e19eb4675d08d89a9db4be92662a615486c021be822b125bc0d21fea6c895d52
---

# Frontend ADR-0518: Training resume requires a saved checkpoint before restarting

## Context

A failed job resumes only from persisted progress.

## Decision

progressStep stands in for a checkpoint row. No progress returns 404 CHECKPOINT_NOT_FOUND before resumeCount/state changes; remaining order mirrors autoResume.

## Consequences

Pre-save failures are not retryable and bookkeeping stays deterministic.

See [archived source comments](archive/source-comments/0518-training-resume-requires-a-saved-checkpoint-before-restarting.md).
