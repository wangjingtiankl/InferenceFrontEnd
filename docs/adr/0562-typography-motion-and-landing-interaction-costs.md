---
status: accepted
date: 2026-12-04
consolidates:
  - "0073"
  - "0074"
  - "0075"
  - "0076"
  - "0077"
  - "0078"
---

# Frontend ADR-0562: Typography, motion, and landing interaction costs

## Context

This domain record consolidates ADR-0073 through ADR-0078. The originals were extracted from source comments on 2026-11-28. Full pre-consolidation bodies and extracted source-comment appendices were removed from the working tree and remain in git history.

## Decision

- **ADR-0073 — CJK serif coverage and language fallback.** Keep English Source Serif, switch Chinese headings to paired sans via :lang(zh), exempt mono identifiers, and allow only the tested landing hero h1 back to serif.
- **ADR-0074 — Shared display font stack source.** Define --font-head once and have Tailwind font-head and landing HEAD_FONT reference it, with explicit CJK fallback after Geist.
- **ADR-0075 — Shared reveal and ambient timing.** Reuse duration tokens, align reveal with badge sheen, shorten cell reveal to fit the stagger, and synchronize sheen/skeleton and ambient/scan cycles.
- **ADR-0076 — Easing and stagger semantics.** Reserve deck easing for landing entry, symmetric in-out for ambient loops, linear for constant-speed progress/marquees, and shared stagger tokens.
- **ADR-0077 — Hero gradient contrast and alpha channels.** Use per-theme RGB channel triplets for three gradient stops through /NN modifiers.
- **ADR-0078 — Hover-only chevron motion limits offscreen cost.** Animate only on host hover, share the rule across group and direct triggers, and retain reduced-motion override.

## Consequences

- **ADR-0073:** New Chinese copy must update the subset or coverage guard; the hero exception stays narrow and test-enforced.
- **ADR-0074:** Stack changes happen in one place; duplication would allow drift and mixed glyphs.
- **ADR-0075:** One token affects multiple surfaces; coordinated timing must be checked across landing and console effects.
- **ADR-0076:** Progress must not appear to decelerate, loops must not jump at seams, and grid changes should not need hand-tuned delays.
- **ADR-0077:** Color changes require contrast and separation checks in both themes; channel form preserves guard and modifier support.
- **ADR-0078:** Scroll-heavy pages avoid infinite offscreen animations; new call sites reuse one behavior.

