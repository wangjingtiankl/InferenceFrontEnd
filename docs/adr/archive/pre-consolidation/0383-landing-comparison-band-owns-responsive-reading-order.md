---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0383-landing-comparison-band-owns-responsive-reading-order.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 82c6931e4b98dc21016380107a668854fa4392904579d521627045dc226aaa1e
---

# Frontend ADR-0383: Landing comparison band owns responsive reading order

## Context

band.tsx lays out the customer and legacy-GPU comparison columns.

## Decision

Keep the current-platform column as the visual and reading-order reference, define the legacy column offset from that reference, and preserve mobile stacking without a second independent layout algorithm.

## Consequences

Columns remain aligned across breakpoints and the comparison reads in the intended order.

See [archived source comments](archive/source-comments/0383-landing-comparison-band-owns-responsive-reading-order.md).
