---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0418-landing-shared-cards-use-hover-as-progressive-enhancement.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 7be1000ee6dd0eb0cb0fdfaca9a0641ca1c21b900c05d2bed4209162d3ddf0fe
---

# Frontend ADR-0418: Landing shared cards use hover as progressive enhancement

## Context

shared.tsx provides the common use-case and feature card shells.

## Decision

Apply hover lift only as an optional enhancement and retain a stable resting state for touch, keyboard, and reduced-motion users.

## Consequences

Cards remain readable and operable without pointer hover.

See [archived source comments](archive/source-comments/0418-landing-shared-cards-use-hover-as-progressive-enhancement.md).
