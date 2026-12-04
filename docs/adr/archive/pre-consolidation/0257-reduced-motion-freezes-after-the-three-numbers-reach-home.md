---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0257-reduced-motion-freezes-after-the-three-numbers-reach-home.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 893c08aa3516fb46e883478ce08f8c67fde14eabdcb7bd0c8c6a5fa604dcb97c
---

# Frontend ADR-0257: Reduced motion freezes after the three numbers reach home

## Context

The static fallback must communicate the completed loop rather than an arbitrary frame.

## Decision

Render just after the final number lands, with the gate flipped and the prior-online row visible.

## Consequences

Reduced-motion users still receive the figure’s complete conclusion.

See [archived source comments](archive/source-comments/0257-reduced-motion-freezes-after-the-three-numbers-reach-home.md).
