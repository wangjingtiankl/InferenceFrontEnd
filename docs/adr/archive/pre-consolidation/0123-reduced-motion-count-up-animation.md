---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0123-reduced-motion-count-up-animation.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 6ce903520e28ce3e6399bc2ba508c1c712a56252ff4bdb23b4c98546eaf09a1f
---

# Frontend ADR-0123: Reduced-motion count-up animation

## Context

Animated counters must settle on changing data without running perpetual animation frames or ignoring reduced-motion preferences.

## Decision

Tween from the current displayed value only when the target changes, round the returned display value, stop at steady state, and bypass animation entirely for reduced motion.

## Consequences

Counters remain continuous across updates, stable views cost no animation work, and accessibility preferences produce the target immediately.

See [archived source comments](archive/source-comments/0123-reduced-motion-count-up-animation.md).
