---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0517-training-detail-keeps-viewer-only-progress-siblings-outside-the-exact-job-projection.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 0ec6849fb907b502469ef67857e497eb2c1f0e80a4016bf092e4fdac8f9c7e58
---

# Frontend ADR-0517: Training detail keeps viewer-only progress siblings outside the exact job projection

## Context

Production detail returns job only; the raw JSON viewer benefits from mock siblings.

## Decision

The mock adds viewer-only progress/status and viewer fields inside job, while jobView stays the exact allow-list. Rendered fields must not consume surplus siblings; progress remains the observability route.

## Consequences

Raw inspection works without weakening the tenant schema or leaking runner internals.

See [archived source comments](archive/source-comments/0517-training-detail-keeps-viewer-only-progress-siblings-outside-the-exact-job-projection.md).
