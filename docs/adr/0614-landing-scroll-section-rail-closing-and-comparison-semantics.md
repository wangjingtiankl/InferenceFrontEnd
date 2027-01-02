---
status: accepted
date: 2026-12-04
consolidates:
  - "0385"
  - "0386"
  - "0387"
  - "0388"
  - "0389"
  - "0390"
---

# Frontend ADR-0614: Landing scroll, section rail, closing, and comparison semantics

## Context

This domain record consolidates ADR-0385 through ADR-0390. The originals were extracted from source comments on 2026-11-28. Full pre-consolidation bodies and extracted source-comment appendices were removed from the working tree and remain in git history.

## Decision

- **ADR-0385 — Landing scroll progress is isolated per page instance.** Install the scroll listener only in the shared landing chrome, update CSS custom state directly, and clean it up on unmount.
- **ADR-0386 — Landing section rail uses one shared index contract.** Derive rail order from shared section indices rather than duplicating per-component counters; only the active section receives emphasis.
- **ADR-0387 — Landing header clock is localized for the active locale.** Format the clock using the active locale and update it through a bounded interval rather than embedding a fixed regional time.
- **ADR-0388 — Landing headings allow natural Chinese line wrapping.** Use wrapping rules suited to Chinese headings and avoid Latin-style forced unbreakable runs.
- **ADR-0389 — Landing closing is an unnumbered signature section.** Treat closing as a signature, not a fifth numbered decision, and exclude it from the numbered section contract.
- **ADR-0390 — Landing closing copy avoids unsupported capacity promises.** Promise procurement and reserved access without saying idle reserved capacity is free, and keep claims within the published reserved-deployment contract.

## Consequences

- **ADR-0385:** Section components do not compete over global scroll state and repeated mounts do not leak listeners.
- **ADR-0386:** Adding or reordering a section cannot silently desynchronize labels and scroll highlighting.
- **ADR-0387:** The indicator remains meaningful for international visitors and does not imply a deployment region.
- **ADR-0388:** Long localized headings fit narrow viewports without clipping or horizontal overflow.
- **ADR-0389:** The narrative has four substantive decision sections while the final CTA remains visually distinct.
- **ADR-0390:** The CTA stays persuasive without misrepresenting pricing or reserved-capacity economics.

