---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0386-landing-section-rail-uses-one-shared-index-contract.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 485c1b45418dc3215bfb6afe94ca9a68fa5d149cba1bb007232a2b52a6d60f22
---

# Frontend ADR-0386: Landing section rail uses one shared index contract

## Context

chrome.tsx maps page sections to the side rail and highlights the current section.

## Decision

Derive rail order from shared section indices rather than duplicating per-component counters; only the active section receives emphasis.

## Consequences

Adding or reordering a section cannot silently desynchronize labels and scroll highlighting.

See [archived source comments](archive/source-comments/0386-landing-section-rail-uses-one-shared-index-contract.md).
