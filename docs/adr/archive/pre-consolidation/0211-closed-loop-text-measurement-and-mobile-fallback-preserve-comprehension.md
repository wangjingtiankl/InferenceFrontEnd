---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0211-closed-loop-text-measurement-and-mobile-fallback-preserve-comprehension.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 9c72781c9b320a6268cc189b2f11615c94eef0d8006a7c9e92605d0ffc14ee25
---

# Frontend ADR-0211: Closed-loop text measurement and mobile fallback preserve comprehension

## Context

The figure contains localized readouts and is hidden on narrow first screens.

## Decision

Remount the engine after a language change so text boxes refresh. On narrow screens omit the figure and expose its meaning through the localized role=img label.

## Consequences

Labels do not overflow after translation, and the hero keeps its primary claim and CTA in the first viewport.

See [archived source comments](archive/source-comments/0211-closed-loop-text-measurement-and-mobile-fallback-preserve-comprehension.md).
