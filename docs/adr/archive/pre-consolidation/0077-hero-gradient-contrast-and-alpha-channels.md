---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0077-hero-gradient-contrast-and-alpha-channels.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 289b23f29d602dadfe911921c18530aa08744cc1a9e93ad18f15056c0d0da0fb
---

# Frontend ADR-0077: Hero gradient contrast and alpha channels

## Context

Large gradient text needs 3:1 contrast and distinct stops in each theme; raw hex is debt and lacks modifier support.

## Decision

Use per-theme RGB channel triplets for three gradient stops through /NN modifiers.

## Consequences

Color changes require contrast and separation checks in both themes; channel form preserves guard and modifier support.

See [archived source comments](archive/source-comments/0077-hero-gradient-contrast-and-alpha-channels.md).
