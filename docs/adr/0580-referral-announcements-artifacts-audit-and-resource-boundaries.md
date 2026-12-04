---
status: accepted
date: 2026-12-04
consolidates:
  - "0181"
  - "0182"
  - "0183"
  - "0184"
  - "0185"
  - "0186"
---

# Frontend ADR-0580: Referral, announcements, artifacts, audit, and resource boundaries

## Context

This domain record consolidates ADR-0181 through ADR-0186. The originals were extracted from source comments on 2026-11-28; their full bodies remain in the pre-consolidation archive, and source-comment appendices remain in the separate source-comment archive.

## Decision

- **ADR-0181 — Referral channel enum is pinned to the wire.** Keep the local list only as a typed mirror and fail compilation when the backend enum changes.
- **ADR-0182 — Announcements are platform-level and CTA-safe.** Use non-org query keys for the unauthenticated platform board, preserve PATCH absent-versus-null semantics, validate CTA paths for console and anonymous public readers, and fall back from optional English copy to required Chinese copy.
- **ADR-0183 — Resource modules own named wire wrappers.** Declare every endpoint-specific post-envelope wrapper in its resource module and assert it through src/types/wire-contract.ts instead of embedding unchecked shapes at call sites.
- **ADR-0184 — API key creation validates presence, not a prefix.** Accept any nonempty newly returned secret beyond the public keyPrefix because the sk-style prefix is backend configuration.
- **ADR-0185 — Artifact upload and download preserve endpoint-specific payloads.** Keep flat init payloads flat, unwrap each multipart key explicitly, return the manifest response whole, and bypass apiFetch for presigned downloads.
- **ADR-0186 — Audit reads preserve filter, envelope, and cursor semantics.** Support exact or family-prefix actions and anonymous actors, accept bare or success-enveloped page objects, treat id as the keyset cursor, and expose total only for rows still satisfying that cursor.

## Consequences

- **ADR-0181:** The console cannot silently accept a retired channel or omit a newly supported one. See [archived source comments](archive/source-comments/0181-referral-channel-enum-is-pinned-to-the-wire.md).
- **ADR-0182:** Announcements work for landing visitors without org context and cannot turn legacy or hand-edited rows into external redirects or dead anonymous links. See [archived source comments](archive/source-comments/0182-announcements-are-platform-level-and-cta-safe.md).
- **ADR-0183:** A wrapper-key rename fails at a route-naming contract line and additive siblings remain visible to the explicit dig. See [archived source comments](archive/source-comments/0183-resource-modules-own-named-wire-wrappers.md).
- **ADR-0184:** A real secret with a different configured prefix is not discarded after a successful creation. See [archived source comments](archive/source-comments/0184-api-key-creation-validates-presence-not-a-prefix.md).
- **ADR-0185:** Upload progress and file lists cannot be corrupted by generic wrapper guesses, and presigned egress retains its separate transport contract. See [archived source comments](archive/source-comments/0185-artifact-upload-and-download-preserve-endpoint-specific-payloads.md).
- **ADR-0186:** The page cannot confuse offset pagination with keyset pagination or present a shrinking later-page total as the full org count. See [archived source comments](archive/source-comments/0186-audit-reads-preserve-filter-envelope-and-cursor-semantics.md).

## Sources

- [ADR-0181 — Referral channel enum is pinned to the wire](archive/pre-consolidation/0181-referral-channel-enum-is-pinned-to-the-wire.md)
- [ADR-0182 — Announcements are platform-level and CTA-safe](archive/pre-consolidation/0182-announcements-are-platform-level-and-cta-safe.md)
- [ADR-0183 — Resource modules own named wire wrappers](archive/pre-consolidation/0183-resource-modules-own-named-wire-wrappers.md)
- [ADR-0184 — API key creation validates presence, not a prefix](archive/pre-consolidation/0184-api-key-creation-validates-presence-not-a-prefix.md)
- [ADR-0185 — Artifact upload and download preserve endpoint-specific payloads](archive/pre-consolidation/0185-artifact-upload-and-download-preserve-endpoint-specific-payloads.md)
- [ADR-0186 — Audit reads preserve filter, envelope, and cursor semantics](archive/pre-consolidation/0186-audit-reads-preserve-filter-envelope-and-cursor-semantics.md)
