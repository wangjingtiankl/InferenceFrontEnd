---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0451-training-submission-and-summaries-never-name-machine-type-or-count.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: bb023b4fd307dea65213ae993fba61afd21d25222ba0b1dc439be84081755ae8
---

# Frontend ADR-0451: Training submission and summaries never name machine type or count

## Context

JobForm, JobList, and useJobActions construct or summarize training jobs.

## Decision

Name the job through base model, version, dataset, method, and optional project only. Keep GPU type/count out of submit bodies and public-facing summaries.

## Consequences

Training remains compliant with the no-machine-details contract across form, API, and list surfaces.

See [archived source comments](archive/source-comments/0451-training-submission-and-summaries-never-name-machine-type-or-count.md).
