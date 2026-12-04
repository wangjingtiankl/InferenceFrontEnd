---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0371-dashboard-fetch-failures-remain-visible-when-lists-are-empty.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 756f946af29d771c226788c928ad0ed71dd3966ba4ec6321ad110d7836107277
---

# Frontend ADR-0371: Dashboard fetch failures remain visible when lists are empty

## Context

GlanceGrid and UpdatesSection conditionally render sections while their query hooks may fail.

## Decision

Keep error and retry UI visible even when the corresponding list is empty; an empty list must not be rendered as a healthy no-data state.

## Consequences

Users can diagnose and retry backend failures instead of mistaking a failed fetch for genuine inactivity.

See [archived source comments](archive/source-comments/0371-dashboard-fetch-failures-remain-visible-when-lists-are-empty.md).
