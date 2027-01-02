---
status: accepted
date: 2026-12-04
consolidates:
  - "0223"
  - "0224"
  - "0225"
  - "0226"
  - "0227"
  - "0228"
---

# Frontend ADR-0587: JSON search, locale, storage, announcements, navigation, and org chrome

## Context

This domain record consolidates ADR-0223 through ADR-0228. The originals were extracted from source comments on 2026-11-28. Full pre-consolidation bodies and extracted source-comment appendices were removed from the working tree and remain in git history.

## Decision

- **ADR-0223 — JSON search highlighting escapes data, query, and replacement independently.** HTML-escape JSON before regex replacement, escape query metacharacters, and insert only a constant mark string. Keep &<> escaping bounded to element content and do not reorder.
- **ADR-0224 — Language switch separates console preference from public URL navigation.** Synchronize i18n and the locale store both ways. On public pages navigate to the localized /en path and persist preference; in console only set the store.
- **ADR-0225 — Nonessential UI preferences degrade safely when storage is unavailable.** Treat write failure as session-only state and allow the announcement to return next session rather than blocking the UI.
- **ADR-0226 — Pinned announcements are the only Layout-level interruption.** Reserve the Layout banner for pinned entries, persist dismissal by announcement id, reuse the public cache, and accept only filtered console-relative action paths.
- **ADR-0227 — Mobile navigation is manifest-derived with explicit layering.** Derive overflow from nav.ts and test coverage. Preserve active indication above the scrim, anchor the edge fade to localized More, and keep theme/language controls reachable.
- **ADR-0228 — Console chrome makes mock mode and org reconciliation visible.** Mount mock before the dev proxy and show a dev-only strip. Render OrgRouteGate around the outlet before org-scoped pages.

## Consequences

- **ADR-0223:** Search highlighting cannot turn JSON or user input into executable markup.
- **ADR-0224:** The toggle never disagrees with content, and public hreflang/OG language remains truthful.
- **ADR-0225:** Storage denial does not break navigation or announcement rendering.
- **ADR-0226:** New pinned announcements can appear, dismissed ones do not nag, and ordinary announcements stay in their own surfaces.
- **ADR-0227:** Every route remains reachable, the current location stays legible, and localization does not break layering.
- **ADR-0228:** Mock traffic never silently reaches a real backend, and protected pages cannot query an unvalidated org.

