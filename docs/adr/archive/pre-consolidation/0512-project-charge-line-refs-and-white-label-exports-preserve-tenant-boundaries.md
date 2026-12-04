---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0512-project-charge-line-refs-and-white-label-exports-preserve-tenant-boundaries.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: aa85324c9bec7c81e40bc9a6f00e7c181986d41a36edca92ed14f7a2fc411286
---

# Frontend ADR-0512: Project charge-line refs and white-label exports preserve tenant boundaries

## Context

Line items and client documents must not expose org internals or cross-project data.

## Decision

Mock ref keys resolve more often than production hashed keys, but footing/labels/categories are exact; this is bounded cosmetic divergence. White-label markdown omits orgId/platform internals, refs must share the project, and versions carry no attribution.

## Consequences

Clients get readable documents without foreign data; easier mock refs are not a production guarantee.

See [archived source comments](archive/source-comments/0512-project-charge-line-refs-and-white-label-exports-preserve-tenant-boundaries.md).
