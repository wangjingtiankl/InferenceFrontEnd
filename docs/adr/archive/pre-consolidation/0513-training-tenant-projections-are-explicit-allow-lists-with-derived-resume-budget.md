---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0513-training-tenant-projections-are-explicit-allow-lists-with-derived-resume-budget.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 15f2d50455cc6d18772568f70de4ee93261e7f5fae6cc7edf0fd9bc2ccf27d17
---

# Frontend ADR-0513: Training tenant projections are explicit allow-lists with derived resume budget

## Context

Training rows contain runner and machine facts that must stay internal.

## Decision

The tenant declares the job and platform the machine. Job/spec views are allow-lists: oom, progressStep, stateChangedAt, framework and maxSteps stay internal; absent outputTarget is omitted. resumeCount becomes derived count/limit/resumedFrom using the resume route’s cap. No eviction path exists, so resumedFrom is null.

## Consequences

New row fields cannot leak and UI/server share resume budget without fabricated lineage.

See [archived source comments](archive/source-comments/0513-training-tenant-projections-are-explicit-allow-lists-with-derived-resume-budget.md).
