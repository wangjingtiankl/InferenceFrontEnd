---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0099-honest-dataset-row-counts.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: a8ef05064526868c060b6fb1f3fb070d01699d58dfc0b17550618a443cb4eb1e
---

# Frontend ADR-0099: Honest dataset row counts

## Context

Dataset rows and downstream evaluation counts depend on what can actually be measured from an uploaded text file.

## Decision

Return zero for unknown or unsupported row counts and count only meaningful non-empty records for supported text formats.

## Consequences

The UI does not claim phantom rows or evaluation work, and unsupported formats fail honestly rather than inheriting a hardcoded count.

See [archived source comments](archive/source-comments/0099-honest-dataset-row-counts.md).
