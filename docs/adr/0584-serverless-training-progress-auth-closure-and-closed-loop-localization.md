---
status: accepted
date: 2026-12-04
consolidates:
  - "0205"
  - "0206"
  - "0207"
  - "0208"
  - "0209"
  - "0210"
---

# Frontend ADR-0584: Serverless, training progress, auth closure, and closed-loop localization

## Context

This domain record consolidates ADR-0205 through ADR-0210. The originals were extracted from source comments on 2026-11-28. Full pre-consolidation bodies and extracted source-comment appendices were removed from the working tree and remain in git history.

## Decision

- **ADR-0205 — Serverless sizing keeps compatibility without machine exposure.** Dig only estimate or the whole declared estimate object, treat deploymentId pending as sold out, and expose no card or metered-create path.
- **ADR-0206 — Training detail has one source for progress.** Return exactly {job} from detail, read progress from observability, leave mock-only viewer siblings untyped, and keep stateTotal distinct by key shape while remaining under the jobs prefix.
- **ADR-0207 — Authentication closure replaces auth forms without opening registration.** A closed surface renders only a maintenance card and home link; registration-only closure also offers login. Stack the logo and title in the narrow card.
- **ADR-0208 — Auth split layout keeps brand hierarchy and avoids duplicate brand copy.** Keep the brand pane desktop-only and visually subordinate. The Logo is the brand name; do not reintroduce another translated copy of the wordmark.
- **ADR-0209 — Auth lifecycle demo is a deliberate subset with a reduced-motion endpoint.** Use canonical state names but omit failed for this demo. Animate the fill with scaleX and freeze on ready for reduced motion.
- **ADR-0210 — Landing closed-loop figure localizes copy and delegates color to CSS.** Inject all copy through i18n, express colors through CSS variables, and keep raw hex values in late.css.

## Consequences

- **ADR-0205:** Compatibility with older estimate responses does not reopen retired machine-facing sizing routes.
- **ADR-0206:** Production wire assertions cannot be weakened by mock-only fields and per-state probes cannot collide with filtered job lists.
- **ADR-0207:** No closed screen can submit to /auth/*, and the longer localized title remains readable.
- **ADR-0208:** The form remains the visual focus and brand renames have one source of truth.
- **ADR-0209:** The illustration stays consistent with deployment vocabulary without becoming a status authority or running timers for reduced-motion users.
- **ADR-0210:** One SVG supports both locales and themes without hard-coded copy or theme-invariant colors.

