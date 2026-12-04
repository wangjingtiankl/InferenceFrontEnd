---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0456-training-mutations-invalidate-the-full-domain-prefix-query-family.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 0725e78e8f5c257dd8a6e12d0849dbbf21183ba4d69e80503fdbbbfdfd3d3804
---

# Frontend ADR-0456: Training mutations invalidate the full domain-prefix query family

## Context

useJobActions refreshes list, dashboard, detail, and observability data after successful mutations.

## Decision

Invalidate training-domain query prefixes broadly enough to cover filtered lists, dashboard summaries, detail, and observability, not only the currently visible list.

## Consequences

Successful actions cannot leave stale derived views elsewhere in the application.

See [archived source comments](archive/source-comments/0456-training-mutations-invalidate-the-full-domain-prefix-query-family.md).
