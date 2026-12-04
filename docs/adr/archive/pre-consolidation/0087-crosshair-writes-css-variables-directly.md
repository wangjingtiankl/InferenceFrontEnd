---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0087-crosshair-writes-css-variables-directly.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: e1df360e61a17b5c315c5389572324628ac78a507351311e78652863fa5e95bf
---

# Frontend ADR-0087: Crosshair writes CSS variables directly

## Context

Pointer coordinates update every mousemove; React state would rerender the page.

## Decision

Write --cx/--cy directly to style and hide the crosshair on touch/narrow screens.

## Consequences

The effect stays cheap at pointer frequency; moving it into state regresses performance.

See [archived source comments](archive/source-comments/0087-crosshair-writes-css-variables-directly.md).
