---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0455-training-resume-verdicts-have-distinct-meanings.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 5c07cb62335a06990357962cccfdd507b8758df72012294f259ea7149525e39e
---

# Frontend ADR-0455: Training resume verdicts have distinct meanings

## Context

useJobActions maps resume failures to quota, checkpoint, budget, and memory outcomes; tests enumerate the contract.

## Decision

Map NON_RECOVERABLE_FAILURE to OOM, RESUME_LIMIT_EXCEEDED to spent resume budget, CHECKPOINT_NOT_FOUND to no saved checkpoint, and QUOTA_EXCEEDED to the concurrency ceiling rather than OOM.

## Consequences

Users receive the correct recovery action and quota failures are not misdiagnosed as memory failures.

See [archived source comments](archive/source-comments/0455-training-resume-verdicts-have-distinct-meanings.md).
