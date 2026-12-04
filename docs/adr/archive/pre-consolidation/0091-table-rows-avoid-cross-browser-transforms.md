---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0091-table-rows-avoid-cross-browser-transforms.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: f745f437e6689fcdde28993cba67f4e34ab7acc3c75b7788cdb1ab0da5ead213
---

# Frontend ADR-0091: Table rows avoid cross-browser transforms

## Context

Transforms on tr are unreliable in Safari and can be ignored or mispositioned.

## Decision

Animate table rows with opacity-only stagger aligned to list-motion delays.

## Consequences

Tables retain reliable entrance motion; transforms would reintroduce Safari defects.

See [archived source comments](archive/source-comments/0091-table-rows-avoid-cross-browser-transforms.md).
