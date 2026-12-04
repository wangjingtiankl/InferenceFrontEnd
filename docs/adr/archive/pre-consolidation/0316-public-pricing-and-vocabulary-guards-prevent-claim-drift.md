---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0316-public-pricing-and-vocabulary-guards-prevent-claim-drift.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 64439f954f6a217a8f324fd97dd8f5595a5edc0f1c9289bb1c7c0fd739a230fd
---

# Frontend ADR-0316: Public pricing and vocabulary guards prevent claim drift

## Context

The landing and calculator locale bundles are public contract surfaces. Tests guard buyer-facing vocabulary, machine-info removal, price-table shape and provenance, sovereignty wording, and the boundary between approved and merely tolerated claims.

## Decision

One shared ban list covers both public pages, including locale keys and reader-side machine terms, with phrase-level and key-level exceptions only. Active concepts have one canonical term, while sovereignty matches must be either approved or explicitly tracked and tracked entries must still match. Price rows collapse repeated size bands into ranges, expose one selected duration at a time, keep unmeasured rows as quote requests, explain hero-versus-table scope before prices, and display the generator content-anchored publication date.

## Consequences

Copy changes cannot silently restore operator jargon, machine capability tables, unqualified sovereignty or zero-retention claims, duplicated synonyms, or stale price framing. The guards are deliberately bounded patterns rather than a substitute for editorial review, and publication dates must change with price content rather than every build.

See [archived source comments](archive/source-comments/0316-public-pricing-and-vocabulary-guards-prevent-claim-drift.md).
