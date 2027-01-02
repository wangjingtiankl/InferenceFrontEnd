---
status: accepted
date: 2026-12-04
consolidates:
  - "0127"
  - "0128"
  - "0129"
  - "0130"
  - "0131"
  - "0132"
---

# Frontend ADR-0571: Protected routes, locale, telemetry, CSS, and proxy parity

## Context

This domain record consolidates ADR-0127 through ADR-0132. The originals were extracted from source comments on 2026-11-28. Full pre-consolidation bodies and extracted source-comment appendices were removed from the working tree and remain in git history.

## Decision

- **ADR-0127 — Protected-route return destination.** Preserve the original path plus query through router state and the return query parameter.
- **ADR-0128 — Public language follows URL without changing preference.** Derive public language from /en/* for document metadata, otherwise use the stored or navigator preference; rendering synchronization must not persist a preference.
- **ADR-0129 — Anonymous protected-route page views.** Emit only anonymous page_view events for protected routes; exclude public pages and omit org, user, and query identity.
- **ADR-0130 — Public, admin, and not-found route boundaries.** Reuse public components under /en/* with the English HTML entry; keep admin routes out of the navigation manifest and rely on the backend guard; render unknown console routes inside the authenticated layout.
- **ADR-0131 — CSS import order is the cascade.** Preserve the former single-file cascade through ordered JavaScript imports rather than CSS @import aggregation.
- **ADR-0132 — Global client error reporting.** Forward window.onerror and unhandledrejection to the client-event endpoint through the shared fire-and-forget, throttled, deduplicated reporter.

## Consequences

- **ADR-0127:** Session expiry does not discard the user destination or dump an authenticated deep link onto the marketing home.
- **ADR-0128:** hreflang and Open Graph language stay correct while merely visiting an English deep link leaves the user preference unchanged.
- **ADR-0129:** Public traffic remains on the anonymous funnel path and page-view reporting cannot become a user or tenant tracking surface.
- **ADR-0130:** English document heads stay correct, operator navigation stays hidden without weakening authorization, and authenticated 404s retain console context.
- **ADR-0131:** Late style overrides are not hoisted ahead of the rules they are meant to override.
- **ADR-0132:** Client crashes outside React boundaries are observable without adding rendering work or duplicate event storms.

