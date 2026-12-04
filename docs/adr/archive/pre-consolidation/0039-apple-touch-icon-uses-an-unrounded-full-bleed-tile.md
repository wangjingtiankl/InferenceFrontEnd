---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0039-apple-touch-icon-uses-an-unrounded-full-bleed-tile.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 2f8869382a2067760f682e747b186eb22892b85ea2689e564911d7aa654f01e5
---

# Frontend ADR-0039: Apple touch icon uses an unrounded full-bleed tile

## Context

Apple applies its own rounded mask and the mark/background are shared with the favicon.

## Decision

Screenshot the 180x180 source without pre-rounded corners, using #111113 and the scaled inline mark geometry.

## Consequences

Pre-rounding double-masks the icon; favicon changes require regenerating the touch icon.

See [archived source comments](archive/source-comments/0039-apple-touch-icon-uses-an-unrounded-full-bleed-tile.md).
