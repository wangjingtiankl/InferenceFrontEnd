---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0040-standalone-open-graph-card-source-contract.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: a51af24987aa3dfdb162d6dbe8647a8605592b1776ff9b530de40f11b7b2368f
---

# Frontend ADR-0040: Standalone Open Graph card source contract

## Context

Social cards are screenshot-generated brand surfaces with published copy, local fonts and layout-specific colors.

## Decision

Keep reproducible 1200x630 sources, raw brand hex outside app tokens, bold sans CJK for preview stability, and bottom corners reserved for the title block.

## Consequences

Copy/font/brand changes require regenerating both cards; app token changes do not propagate automatically.

See [archived source comments](archive/source-comments/0040-standalone-open-graph-card-source-contract.md).
