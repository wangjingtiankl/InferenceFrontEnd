---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0186-audit-reads-preserve-filter-envelope-and-cursor-semantics.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 986030125a749193e32e4c9b939a9953c8cbad73c739954bd6f462762e0765c6
---

# Frontend ADR-0186: Audit reads preserve filter, envelope, and cursor semantics

## Context

The audit resource and tests cover the read-only org audit trail.

## Decision

Support exact or family-prefix actions and anonymous actors, accept bare or success-enveloped page objects, treat id as the keyset cursor, and expose total only for rows still satisfying that cursor.

## Consequences

The page cannot confuse offset pagination with keyset pagination or present a shrinking later-page total as the full org count.

See [archived source comments](archive/source-comments/0186-audit-reads-preserve-filter-envelope-and-cursor-semantics.md).
