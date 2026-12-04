---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0088-hero-title-sizing-follows-column-width-and-language.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 3aae7f1b4535e3a12d6c74cf4bfa361dc6510b0a885861a7f276934cc1f85911
---

# Frontend ADR-0088: Hero title sizing follows column width and language

## Context

Viewport sizing diverged from the hero column at large breakpoints, and English needs separate line-length calibration. The commented 11.43cqi English value is stale; code uses 11.2cqi.

## Decision

Use an inline-size container and --hero-cqi knob, 13.61cqi for large Chinese, and 11.2cqi plus a separate lead multiplier for English.

## Consequences

Grid, copy or language changes require rechecking wrapping in both languages.

See [archived source comments](archive/source-comments/0088-hero-title-sizing-follows-column-width-and-language.md).
