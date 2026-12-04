---
status: accepted
date: 2026-12-04
consolidates:
  - "0487"
  - "0488"
  - "0489"
  - "0490"
  - "0491"
  - "0492"
---

# Frontend ADR-0631: Announcement URLs, audit filters, phone auth, registration, and refresh

## Context

This domain record consolidates ADR-0487 through ADR-0492. The originals were extracted from source comments on 2026-11-28; their full bodies remain in the pre-consolidation archive, and source-comment appendices remain in the separate source-comment archive.

## Decision

- **ADR-0487 — Announcement action URLs duplicate the console safe-path whitelist.** The local verbatim whitelist allows a leading slash and rejects whitespace, backslashes, and protocol-relative URLs.
- **ADR-0488 — Announcement live windows and PATCH field presence are wire contracts.** Live means startsAt null or <= now and endsAt null or > now. PATCH leaves absent fields untouched, clears explicit null, and rejects a present unparsable instant with 400.
- **ADR-0489 — Audit reads are member-visible, read-only, filtered, and keyset-paginated.** Action is exact or family.* prefix; actor/resource fields are exact; after/before are inclusive instants; ULID id is the keyset cursor. total includes the cursor and shrinks after page one, nextCursor is the last id, and only org members read their ledger.
- **ADR-0490 — Audit date-time filters compare instants rather than text.** Parse after and before before comparing createdAt.
- **ADR-0491 — Phone authentication normalizes and consumes OTPs with replay-safe semantics.** E.164 passes, 11-digit mainland numbers gain +86, and other values pass format checking. Expiry is 410, mismatch increments attempts and is 401, match consumes, and consumed/missing replay is INVALID_OTP; rows remain for the 60s resend interval. Unknown phone is 404 and devCode is returned.
- **ADR-0492 — Auth system probes, registration, and refresh preserve their distinct wire contracts.** System probes return bare objects with no SaasKit envelope. Registration creates a personal organization and session cookie. Refresh rotates the session for exactly one guarded-request replay.

## Consequences

- **ADR-0487:** Mock links cannot bypass console validation; whitelist changes must be mirrored deliberately. See [archived source comments](archive/source-comments/0487-announcement-action-urls-duplicate-the-console-safe-path-whitelist.md).
- **ADR-0488:** Scheduling matches backend SQL and invalid values are not mistaken for absent fields. See [archived source comments](archive/source-comments/0488-announcement-live-windows-and-patch-field-presence-are-wire-contracts.md).
- **ADR-0489:** The UI must not treat later-page totals as global, foreign orgs fail closed, and no audit-write route exists. See [archived source comments](archive/source-comments/0489-audit-reads-are-member-visible-read-only-filtered-and-keyset-paginated.md).
- **ADR-0490:** Equivalent instants filter consistently. See [archived source comments](archive/source-comments/0490-audit-date-time-filters-compare-instants-rather-than-text.md).
- **ADR-0491:** Errors and resend timing match production, codes cannot be reused, and phone auth is testable without SMS. See [archived source comments](archive/source-comments/0491-phone-authentication-normalizes-and-consumes-otps-with-replay-safe-semantics.md).
- **ADR-0492:** Probe consumers see the expected unwrapped shape, post-register navigation is authenticated, and transient expiry needs no manual retry. See [archived source comments](archive/source-comments/0492-auth-system-probes-registration-and-refresh-preserve-their-distinct-wire-contracts.md).

## Sources

- [ADR-0487 — Announcement action URLs duplicate the console safe-path whitelist](archive/pre-consolidation/0487-announcement-action-urls-duplicate-the-console-safe-path-whitelist.md)
- [ADR-0488 — Announcement live windows and PATCH field presence are wire contracts](archive/pre-consolidation/0488-announcement-live-windows-and-patch-field-presence-are-wire-contracts.md)
- [ADR-0489 — Audit reads are member-visible, read-only, filtered, and keyset-paginated](archive/pre-consolidation/0489-audit-reads-are-member-visible-read-only-filtered-and-keyset-paginated.md)
- [ADR-0490 — Audit date-time filters compare instants rather than text](archive/pre-consolidation/0490-audit-date-time-filters-compare-instants-rather-than-text.md)
- [ADR-0491 — Phone authentication normalizes and consumes OTPs with replay-safe semantics](archive/pre-consolidation/0491-phone-authentication-normalizes-and-consumes-otps-with-replay-safe-semantics.md)
- [ADR-0492 — Auth system probes, registration, and refresh preserve their distinct wire contracts](archive/pre-consolidation/0492-auth-system-probes-registration-and-refresh-preserve-their-distinct-wire-contracts.md)
