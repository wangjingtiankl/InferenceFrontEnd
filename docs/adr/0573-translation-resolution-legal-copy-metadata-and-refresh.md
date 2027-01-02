---
status: accepted
date: 2026-12-04
consolidates:
  - "0139"
  - "0140"
  - "0141"
  - "0142"
  - "0143"
  - "0144"
---

# Frontend ADR-0573: Translation resolution, legal copy, metadata, and refresh

## Context

This domain record consolidates ADR-0139 through ADR-0144. The originals were extracted from source comments on 2026-11-28. Full pre-consolidation bodies and extracted source-comment appendices were removed from the working tree and remain in git history.

## Decision

- **ADR-0139 — Static translation keys must resolve.** Resolve exact paths, plural bases, array indices, and the pricing namespace; deliberately exclude dynamic concatenations and option-bearing calls from the static-key regex.
- **ADR-0140 — Legal copy is language-specific and structurally stable.** Keep legal copy out of component source, forbid Chinese in English body text, compare clause counts rather than translated titles, and avoid raw JSON serialization in TSX.
- **ADR-0141 — Document-head copy exactly mirrors visible copy.** Require exact subtitle and hero-title equality across the page, document head, and OG card, ignoring only the documented whitespace differences.
- **ADR-0142 — Operator capability copy stays out of public bundles.** Keep the card-hour ladder and its key names in the operator-only book, load it through the lazy Billing route, register its namespace, and verify public books contain neither values nor revealing keys.
- **ADR-0143 — Dynamic i18n keys retain autocomplete safely.** Allow dynamic keys while preserving known-key autocomplete, enforce strict runtime checks in tests, and keep export {} so the declaration augments rather than replaces i18next.
- **ADR-0144 — Refresh is silent for an existing session.** Do not set loading when a user is already loaded because AuthGate refreshes on every route change.

## Consequences

- **ADR-0139:** A typo present in both locale books is caught even though parity alone would report equal key sets.
- **ADR-0140:** English legal routes cannot regress to Chinese clauses or drift structurally while translated headings remain free to differ.
- **ADR-0141:** Search results and share cards cannot keep an obsolete headline after the visible landing page changes.
- **ADR-0142:** Anonymous visitors cannot read the platform capability ladder, while the operator page cannot render raw pricing namespace keys.
- **ADR-0143:** Dynamic runtime keys remain usable without disabling editor completion or replacing the upstream module types.
- **ADR-0144:** Navigation does not unmount the Layout subtree or replace the console with a full-screen spinner.

