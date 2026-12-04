---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0384-landing-reveal-animation-is-opt-in-and-reduced-motion-aware.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 9cc388daf72852cf709f16af0f9620913495adcdcdcca81227551dc005acbafe
---

# Frontend ADR-0384: Landing reveal animation is opt-in and reduced-motion aware

## Context

chrome.tsx and the closing section share the head-reveal transition classes.

## Decision

Apply reveal motion only when the paired reveal and in-view classes are present, and disable transitions for reduced motion. Entering visibility is progressive enhancement, not a prerequisite for reading.

## Consequences

Content remains visible and stable when animation is unsupported or reduced motion is requested.

See [archived source comments](archive/source-comments/0384-landing-reveal-animation-is-opt-in-and-reduced-motion-aware.md).
