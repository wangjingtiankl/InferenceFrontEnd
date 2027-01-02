---
status: accepted
date: 2026-12-04
consolidates:
  - "0253"
  - "0254"
  - "0255"
  - "0256"
  - "0257"
  - "0258"
---

# Frontend ADR-0592: Closed-loop failure handling, timing, and offscreen playback

## Context

This domain record consolidates ADR-0253 through ADR-0258. The originals were extracted from source comments on 2026-11-28. Full pre-consolidation bodies and extracted source-comment appendices were removed from the working tree and remain in git history.

## Decision

- **ADR-0253 — Missing scene wiring fails loudly.** Throw when a required element is missing rather than silently drawing a partial figure.
- **ADR-0254 — Engine-created SVG nodes are removed for StrictMode remounts.** Track every engine-created node and remove all of them during cleanup.
- **ADR-0255 — Deployment-relative time removes the loop seam as a special case.** Anchor narrative events to depT while continuing to use gn for geometry.
- **ADR-0256 — Removed CSS animations are tolerated during timeline synchronization.** Catch the invalid-state case and continue synchronizing remaining animations.
- **ADR-0257 — Reduced motion freezes after the three numbers reach home.** Render just after the final number lands, with the gate flipped and the prior-online row visible.
- **ADR-0258 — Offscreen closed-loop playback pauses.** Use IntersectionObserver to stop the animation loop while the figure is offscreen.

## Consequences

- **ADR-0253:** Contract drift is visible immediately instead of producing a broken hero.
- **ADR-0254:** Probe, tick, claim, and measurement nodes cannot double on the second mount.
- **ADR-0255:** Deployment, gate, ticket, and landing events remain linear across wraparound.
- **ADR-0256:** A removed decorative animation cannot abort the main render loop.
- **ADR-0257:** Reduced-motion users still receive the figure’s complete conclusion.
- **ADR-0258:** An invisible illustration does not continue consuming CPU.

