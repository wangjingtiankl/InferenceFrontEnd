---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0462-training-query-key-hierarchy-supports-scoped-list-invalidation.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 043397dded9fd5d424a5f6b77e56e6f204ec89f8282324b3d28bed53d8b05f13
---

# Frontend ADR-0462: Training query-key hierarchy supports scoped list invalidation

## Context

useJobsList constructs query keys for organization and filters.

## Decision

Keep organization scope as the stable prefix and append filter identity so domain-level invalidation can cover every filtered list.

## Consequences

Cache entries remain tenant-isolated while broad training mutations can refresh all relevant views.

See [archived source comments](archive/source-comments/0462-training-query-key-hierarchy-supports-scoped-list-invalidation.md).
