---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0421-landing-tier-controls-share-one-class-and-selection-contract.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 3a5f97fa378f34a8627e45c520f97c2c4cb154785111e4a0926b359779f63789
---

# Frontend ADR-0421: Landing tier controls share one class and selection contract

## Context

shared.tsx supplies the segmented control styling used by pricing and related landing controls.

## Decision

Define selected and unselected states in one shared class contract rather than copying component-specific class combinations.

## Consequences

Keyboard focus, active color, and spacing remain consistent across tier controls.

See [archived source comments](archive/source-comments/0421-landing-tier-controls-share-one-class-and-selection-contract.md).
