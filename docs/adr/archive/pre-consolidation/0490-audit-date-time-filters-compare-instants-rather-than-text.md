---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0490-audit-date-time-filters-compare-instants-rather-than-text.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 8893addb316f15ab22b0d5edb194937f8b18e45d7f65a526290a15df31358c0e
---

# Frontend ADR-0490: Audit date-time filters compare instants rather than text

## Context

Offsets and bare days make lexicographic order unsafe.

## Decision

Parse after and before before comparing createdAt.

## Consequences

Equivalent instants filter consistently.

See [archived source comments](archive/source-comments/0490-audit-date-time-filters-compare-instants-rather-than-text.md).
