---
status: accepted
date: 2026-12-04
consolidates:
  - "0379"
  - "0380"
  - "0381"
  - "0382"
  - "0383"
  - "0384"
---

# Frontend ADR-0613: Evaluation configuration and landing interaction contracts

## Context

This domain record consolidates ADR-0379 through ADR-0384. The originals were extracted from source comments on 2026-11-28. Full pre-consolidation bodies and extracted source-comment appendices were removed from the working tree and remain in git history.

## Decision

- **ADR-0379 — Evaluation judge configuration preserves the selected scorer.** Keep the selected scorer contract intact when constructing and submitting judge configuration rather than replacing it with a display-only value.
- **ADR-0380 — Optional project attribution is omitted when blank.** Include projectId only when a project is actually selected; blank form state must not be serialized as an empty attribution.
- **ADR-0381 — Landing use-case rotation is deterministic and accessible.** Use a nine-second interval only for the first visible directory instance, pause on pointer or keyboard interaction, respect reduced motion, and restore autoplay only after the reason for pausing ends. Keep the first tabbable item from forcing a second duplicate timer.
- **ADR-0382 — Landing use-case examples avoid invented metrics.** Use recognizable role and workflow examples without adding unverified performance or savings figures.
- **ADR-0383 — Landing comparison band owns responsive reading order.** Keep the current-platform column as the visual and reading-order reference, define the legacy column offset from that reference, and preserve mobile stacking without a second independent layout algorithm.
- **ADR-0384 — Landing reveal animation is opt-in and reduced-motion aware.** Apply reveal motion only when the paired reveal and in-view classes are present, and disable transitions for reduced motion. Entering visibility is progressive enhancement, not a prerequisite for reading.

## Consequences

- **ADR-0379:** Evaluation jobs run the scorer the user selected and server-side judgments match the form.
- **ADR-0380:** Jobs remain correctly unscoped by default and no invalid empty identifier reaches the backend.
- **ADR-0381:** The story remains understandable without animation, assistive and keyboard users are not surprised, and hidden directories do not consume timers.
- **ADR-0382:** The landing page stays specific without making unsupported quantitative claims.
- **ADR-0383:** Columns remain aligned across breakpoints and the comparison reads in the intended order.
- **ADR-0384:** Content remains visible and stable when animation is unsupported or reduced motion is requested.

