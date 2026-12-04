---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0267-text-wipes-use-measured-boundaries-and-stable-anchors.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 25a25dd8a95ecc2d4c2e3c4a2decddd1f335b7939cf3109cafb56147622cf962
---

# Frontend ADR-0267: Text wipes use measured boundaries and stable anchors

## Context

Localized labels change width, and clipping a right-aligned number can expose a misleading partial glyph.

## Decision

Cache boxes by id, content, and font size; measure after language/breakpoint changes; fade right-aligned strings whole; keep default gate width when measurement fails.

## Consequences

Wipes do not split characters, stale measurements do not survive translation, and non-measuring environments retain a fallback.

See [archived source comments](archive/source-comments/0267-text-wipes-use-measured-boundaries-and-stable-anchors.md).
