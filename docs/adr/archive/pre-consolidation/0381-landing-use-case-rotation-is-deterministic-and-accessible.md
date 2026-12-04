---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0381-landing-use-case-rotation-is-deterministic-and-accessible.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: a013640b576d758fb1c0e554d16a2900c8a5c0da296c4ab425af5ff3bc98b15d
---

# Frontend ADR-0381: Landing use-case rotation is deterministic and accessible

## Context

UseCaseDirectory rotates examples on the landing page with autoplay, hover, focus, and reduced-motion behavior.

## Decision

Use a nine-second interval only for the first visible directory instance, pause on pointer or keyboard interaction, respect reduced motion, and restore autoplay only after the reason for pausing ends. Keep the first tabbable item from forcing a second duplicate timer.

## Consequences

The story remains understandable without animation, assistive and keyboard users are not surprised, and hidden directories do not consume timers.

See [archived source comments](archive/source-comments/0381-landing-use-case-rotation-is-deterministic-and-accessible.md).
