---
status: accepted
date: 2026-12-04
consolidates:
  - "0085"
  - "0086"
  - "0087"
  - "0088"
  - "0089"
  - "0090"
---

# Frontend ADR-0564: Landing visibility, texture, and closed-loop geometry

## Context

This domain record consolidates ADR-0085 through ADR-0090. The originals were extracted from source comments on 2026-11-28; their full bodies remain in the pre-consolidation archive, and source-comment appendices remain in the separate source-comment archive.

## Decision

- **ADR-0085 — Print and screenshot visibility without IntersectionObserver.** Keep content visible by default and treat entrance animation as progressive enhancement.
- **ADR-0086 — Single blueprint paper texture and masking.** Use one 44px indigo grid, symmetric entry/exit masks with hero bottom fade, and grain between navigation and content.
- **ADR-0087 — Crosshair writes CSS variables directly.** Write --cx/--cy directly to style and hide the crosshair on touch/narrow screens.
- **ADR-0088 — Hero title sizing follows column width and language.** Use an inline-size container and --hero-cqi knob, 13.61cqi for large Chinese, and 11.2cqi plus a separate lead multiplier for English.
- **ADR-0089 — Closed-loop portability theme and timeline contract.** Scope cl- classes/colors under .closed-loop, use landing fonts and theme classes, keep a 14-second CSS cycle aligned to script time, and let script write only var()/color-mix expressions.
- **ADR-0090 — Closed-loop responsive and SVG geometry rules.** Do not set display:flex in late CSS, tie width to the 52% column with a max fallback, use custom properties for SVG stroke/filter, and size ticket rectangles in CSS rather than setAttribute.

## Consequences

- **ADR-0085:** Observer or JS failures cannot remove substantive content. See [archived source comments](archive/source-comments/0085-print-and-screenshot-visibility-without-intersectionobserver.md).
- **ADR-0086:** New transparent sections reuse the treatment; extra textures or z-order changes break continuity and legibility. See [archived source comments](archive/source-comments/0086-single-blueprint-paper-texture-and-masking.md).
- **ADR-0087:** The effect stays cheap at pointer frequency; moving it into state regresses performance. See [archived source comments](archive/source-comments/0087-crosshair-writes-css-variables-directly.md).
- **ADR-0088:** Grid, copy or language changes require rechecking wrapping in both languages. See [archived source comments](archive/source-comments/0088-hero-title-sizing-follows-column-width-and-language.md).
- **ADR-0089:** Generic names collide, fixed script colors break themes, and duration drift makes the gate jump; the old prototype is provenance, not a dependency. See [archived source comments](archive/source-comments/0089-closed-loop-portability-theme-and-timeline-contract.md).
- **ADR-0090:** Tailwind hidden stays authoritative on mobile, script colors are not overridden, and font changes do not overflow tickets. See [archived source comments](archive/source-comments/0090-closed-loop-responsive-and-svg-geometry-rules.md).

## Sources

- [ADR-0085 — Print and screenshot visibility without IntersectionObserver](archive/pre-consolidation/0085-print-and-screenshot-visibility-without-intersectionobserver.md)
- [ADR-0086 — Single blueprint paper texture and masking](archive/pre-consolidation/0086-single-blueprint-paper-texture-and-masking.md)
- [ADR-0087 — Crosshair writes CSS variables directly](archive/pre-consolidation/0087-crosshair-writes-css-variables-directly.md)
- [ADR-0088 — Hero title sizing follows column width and language](archive/pre-consolidation/0088-hero-title-sizing-follows-column-width-and-language.md)
- [ADR-0089 — Closed-loop portability theme and timeline contract](archive/pre-consolidation/0089-closed-loop-portability-theme-and-timeline-contract.md)
- [ADR-0090 — Closed-loop responsive and SVG geometry rules](archive/pre-consolidation/0090-closed-loop-responsive-and-svg-geometry-rules.md)
