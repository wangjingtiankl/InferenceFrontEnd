---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0131-css-import-order-is-the-cascade.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: f4024052df058651b69f1e68879179c1b3bbab6e13ae85c54d2e14b94d31ed1d
---

# Frontend ADR-0131: CSS import order is the cascade

## Context

The ordered stylesheet imports in src/main.tsx.

## Decision

Preserve the former single-file cascade through ordered JavaScript imports rather than CSS @import aggregation.

## Consequences

Late style overrides are not hoisted ahead of the rules they are meant to override.

See [archived source comments](archive/source-comments/0131-css-import-order-is-the-cascade.md).
