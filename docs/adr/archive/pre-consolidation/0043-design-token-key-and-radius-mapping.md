---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0043-design-token-key-and-radius-mapping.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: b56b263bd768f27e92e4a66413df2a03855fcb83d282026a305033555523337d
---

# Frontend ADR-0043: Design-token key and radius mapping

## Context

Tailwind utility names and CSS variable names differ, and default radius steps lack CSS variables.

## Decision

Map named radii explicitly, default other keys to --${key}, use the enterprise-raised fallback, and exclude default steps and rounded-full.

## Consequences

Renames require mapping updates; the fallback is a compatibility bridge, not general fuzzy matching.

See [archived source comments](archive/source-comments/0043-design-token-key-and-radius-mapping.md).
