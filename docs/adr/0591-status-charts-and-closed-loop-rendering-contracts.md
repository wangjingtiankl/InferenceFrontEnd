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

This domain record consolidates ADR-0247 through ADR-0252. The originals were extracted from source comments on 2026-11-28; their full bodies remain in the pre-consolidation archive, and source-comment appendices remain in the separate source-comment archive.

## Decision

- **ADR-0247 — Status charts preserve semantic color and total-relative lengths.** Normalize bar lengths to the total rather than the largest value, and map unknown labels to indigo/info instead of muted gray.
- **ADR-0248 — Closed-loop DOM writes use CSS variables to survive the SVG cascade.** Write dynamic styles through inline custom properties, keep color mixing as expressions, and use inline styles only where they must outrank CSS.
- **ADR-0249 — Closed-loop scene copy is injected and flow-light period is path-derived.** Inject runtime copy through i18n and derive the flow-light dash period as one quarter of total arc length.
- **ADR-0250 — Closed-loop engine has one timeline for live and reduced rendering.** Keep one timeline and express colors as CSS-variable references for class-driven theme changes.
- **ADR-0251 — CSS and script animation durations share the fourteen-second loop.** Set CSS animation duration to the same 14-second period as the loop.
- **ADR-0252 — SVG measurement failure falls back to the static JSX scene.** Return an empty engine handle when path measurement is unavailable and leave static SVG intact.

## Consequences

- **ADR-0247:** A displayed percentage fills the same percentage of its track, and unknown states remain informational. See [archived source comments](archive/source-comments/0247-status-charts-preserve-semantic-color-and-total-relative-lengths.md).
- **ADR-0248:** Theme changes are resolved by CSS without cached RGB drift, and script values are not silently overridden. See [archived source comments](archive/source-comments/0248-closed-loop-dom-writes-use-css-variables-to-survive-the-svg-cascade.md).
- **ADR-0249:** No Chinese copy is hard-coded, and light cadence remains consistent if geometry changes. See [archived source comments](archive/source-comments/0249-closed-loop-scene-copy-is-injected-and-flow-light-period-is-path-derived.md).
- **ADR-0250:** Live playback and static reduced-motion frames cannot disagree, and themes remain CSS-owned. See [archived source comments](archive/source-comments/0250-closed-loop-engine-has-one-timeline-for-live-and-reduced-rendering.md).
- **ADR-0251:** Wraparound does not introduce a visible phase jump. See [archived source comments](archive/source-comments/0251-css-and-script-animation-durations-share-the-fourteen-second-loop.md).
- **ADR-0252:** The component remains renderable without inventing geometry. See [archived source comments](archive/source-comments/0252-svg-measurement-failure-falls-back-to-the-static-jsx-scene.md).

## Sources

- [ADR-0247 — Status charts preserve semantic color and total-relative lengths](archive/pre-consolidation/0247-status-charts-preserve-semantic-color-and-total-relative-lengths.md)
- [ADR-0248 — Closed-loop DOM writes use CSS variables to survive the SVG cascade](archive/pre-consolidation/0248-closed-loop-dom-writes-use-css-variables-to-survive-the-svg-cascade.md)
- [ADR-0249 — Closed-loop scene copy is injected and flow-light period is path-derived](archive/pre-consolidation/0249-closed-loop-scene-copy-is-injected-and-flow-light-period-is-path-derived.md)
- [ADR-0250 — Closed-loop engine has one timeline for live and reduced rendering](archive/pre-consolidation/0250-closed-loop-engine-has-one-timeline-for-live-and-reduced-rendering.md)
- [ADR-0251 — CSS and script animation durations share the fourteen-second loop](archive/pre-consolidation/0251-css-and-script-animation-durations-share-the-fourteen-second-loop.md)
- [ADR-0252 — SVG measurement failure falls back to the static JSX scene](archive/pre-consolidation/0252-svg-measurement-failure-falls-back-to-the-static-jsx-scene.md)
