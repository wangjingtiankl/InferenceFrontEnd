---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0259-engine-can-draw-before-localized-copy-is-ready.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 3eefbd62aaf7b042a945cddbc82ad13f2976aeb1c42f7957ad048c350f4c1ef7
---

# Frontend ADR-0259: Engine can draw before localized copy is ready

## Context

Scene construction can run before i18n populates all strings.

## Decision

Fall back to empty strings when scene copy is unavailable.

## Consequences

Initial geometry and animation setup do not depend on translation initialization order.

See [archived source comments](archive/source-comments/0259-engine-can-draw-before-localized-copy-is-ready.md).
