---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0400-landing-section-indices-are-the-single-narrative-source-of-truth.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 9032fa9986974ff87b5ca516f8234139a375e59ba931f9eb40029261bd99d2dd
---

# Frontend ADR-0400: Landing section indices are the single narrative source of truth

## Context

content.ts defines section identifiers and indices consumed by chrome, comparison, and closing.

## Decision

Use the shared index map for all numbered sections and resolve an unknown identifier to a stable fallback rather than deriving a new order locally.

## Consequences

Navigation, rail highlighting, and section numbering remain synchronized as the page changes.

See [archived source comments](archive/source-comments/0400-landing-section-indices-are-the-single-narrative-source-of-truth.md).
