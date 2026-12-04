---
status: accepted
date: 2026-12-04
consolidates:
  - "0235"
  - "0236"
  - "0237"
  - "0238"
  - "0239"
  - "0240"
---

# Frontend ADR-0589: Org URLs, phone auth, projects, public locale, and referral binding

## Context

This domain record consolidates ADR-0235 through ADR-0240. The originals were extracted from source comments on 2026-11-28; their full bodies remain in the pre-consolidation archive, and source-comment appendices remain in the separate source-comment archive.

## Decision

- **ADR-0235 — Protected URLs carry truthful validated org context.** Let a member UUID deep link win, converge absent/non-member params to the active org, and block the outlet while loading or switching. Shape validation remains owned by org-id and backend enforcement remains authoritative.
- **ADR-0236 — Org navigation marker is read during render to prevent stale-param reversion.** Keep navChanged as a ref read during render; a state mirror would retrigger the effect and could restore a stale param.
- **ADR-0237 — Org gate fallback stays local to avoid an import cycle.** Keep fallback markup local to OrgRouteGate.
- **ADR-0238 — Phone OTP surfaces are chosen before verification.** Select /login or /register up front from page mode rather than guessing after USER_NOT_FOUND. In mock mode expose devCode because no SMS channel exists.
- **ADR-0239 — Project attribution offers active projects and preserves the unattributed default.** Offer only active projects and keep the empty choice as unattributed; the backend returns 409 for an archived project selected through stale UI.
- **ADR-0240 — Public links preserve the active public locale.** Map public targets through localizedPublicPath and pass console targets through unchanged.

## Consequences

- **ADR-0235:** Protected links are shareable and org-scoped queries never fire against an unvalidated tenant. See [archived source comments](archive/source-comments/0235-protected-urls-carry-truthful-validated-org-context.md).
- **ADR-0236:** Header switches, createOrg, deep links, and back/forward navigation converge without fighting. See [archived source comments](archive/source-comments/0236-org-navigation-marker-is-read-during-render-to-prevent-stale-param-reversion.md).
- **ADR-0237:** The component boundary remains acyclic while preserving visual consistency. See [archived source comments](archive/source-comments/0237-org-gate-fallback-stays-local-to-avoid-an-import-cycle.md).
- **ADR-0238:** A wrong-surface attempt cannot burn the code, and local development remains sign-in-able. See [archived source comments](archive/source-comments/0238-phone-otp-surfaces-are-chosen-before-verification.md).
- **ADR-0239:** The picker matches server acceptance and does not invent a project when none was chosen. See [archived source comments](archive/source-comments/0239-project-attribution-offers-active-projects-and-preserves-the-unattributed-default.md).
- **ADR-0240:** Public navigation preserves hreflang/OG language without creating nonexistent localized console routes. See [archived source comments](archive/source-comments/0240-public-links-preserve-the-active-public-locale.md).

## Sources

- [ADR-0235 — Protected URLs carry truthful validated org context](archive/pre-consolidation/0235-protected-urls-carry-truthful-validated-org-context.md)
- [ADR-0236 — Org navigation marker is read during render to prevent stale-param reversion](archive/pre-consolidation/0236-org-navigation-marker-is-read-during-render-to-prevent-stale-param-reversion.md)
- [ADR-0237 — Org gate fallback stays local to avoid an import cycle](archive/pre-consolidation/0237-org-gate-fallback-stays-local-to-avoid-an-import-cycle.md)
- [ADR-0238 — Phone OTP surfaces are chosen before verification](archive/pre-consolidation/0238-phone-otp-surfaces-are-chosen-before-verification.md)
- [ADR-0239 — Project attribution offers active projects and preserves the unattributed default](archive/pre-consolidation/0239-project-attribution-offers-active-projects-and-preserves-the-unattributed-default.md)
- [ADR-0240 — Public links preserve the active public locale](archive/pre-consolidation/0240-public-links-preserve-the-active-public-locale.md)
