---
status: accepted
date: 2026-12-04
consolidates:
  - "0247"
  - "0248"
  - "0249"
  - "0250"
  - "0251"
  - "0252"
---

# Frontend ADR-0591: Status charts and closed-loop rendering contracts

## Context

This domain record consolidates ADR-0247 through ADR-0252. The originals were extracted from source comments on 2026-11-28. Full pre-consolidation bodies and extracted source-comment appendices were removed from the working tree and remain in git history.

## Decision

- **ADR-0247 — Status charts preserve semantic color and total-relative lengths.** Normalize bar lengths to the total rather than the largest value, and map unknown labels to indigo/info instead of muted gray.
- **ADR-0248 — Closed-loop DOM writes use CSS variables to survive the SVG cascade.** Write dynamic styles through inline custom properties, keep color mixing as expressions, and use inline styles only where they must outrank CSS.
- **ADR-0249 — Closed-loop scene copy is injected and flow-light period is path-derived.** Inject runtime copy through i18n and derive the flow-light dash period as one quarter of total arc length.
- **ADR-0250 — Closed-loop engine has one timeline for live and reduced rendering.** Keep one timeline and express colors as CSS-variable references for class-driven theme changes.
- **ADR-0251 — CSS and script animation durations share the fourteen-second loop.** Set CSS animation duration to the same 14-second period as the loop.
- **ADR-0252 — SVG measurement failure falls back to the static JSX scene.** Return an empty engine handle when path measurement is unavailable and leave static SVG intact.

## Consequences

- **ADR-0247:** A displayed percentage fills the same percentage of its track, and unknown states remain informational.
- **ADR-0248:** Theme changes are resolved by CSS without cached RGB drift, and script values are not silently overridden.
- **ADR-0249:** No Chinese copy is hard-coded, and light cadence remains consistent if geometry changes.
- **ADR-0250:** Live playback and static reduced-motion frames cannot disagree, and themes remain CSS-owned.
- **ADR-0251:** Wraparound does not introduce a visible phase jump.
- **ADR-0252:** The component remains renderable without inventing geometry.

