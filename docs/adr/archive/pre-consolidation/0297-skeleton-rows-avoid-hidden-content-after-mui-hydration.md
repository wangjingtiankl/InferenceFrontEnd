---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0297-skeleton-rows-avoid-hidden-content-after-mui-hydration.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 5662d72ca7d00a30f129a2147a58e55c8781d60f4dca247c6239edb5f7f00159
---

# Frontend ADR-0297: Skeleton rows avoid hidden content after MUI hydration

## Context

The initial skeleton render must not wait on MUI runtime generation.

## Decision

Keep the CSS module class on every skeleton row for immediate hidden styling.

## Consequences

There is no flash of raw placeholder text during hydration.

See [archived source comments](archive/source-comments/0297-skeleton-rows-avoid-hidden-content-after-mui-hydration.md).
