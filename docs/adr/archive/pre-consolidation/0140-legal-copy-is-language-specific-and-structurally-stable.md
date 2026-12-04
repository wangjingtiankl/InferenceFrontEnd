---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0140-legal-copy-is-language-specific-and-structurally-stable.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: c642244f8d0c423cab5268b967797e8c4820a0e1b601d18ae4d568c64fbbbbd8
---

# Frontend ADR-0140: Legal copy is language-specific and structurally stable

## Context

Public legal-page tests compare zh/en clauses and rendered English copy.

## Decision

Keep legal copy out of component source, forbid Chinese in English body text, compare clause counts rather than translated titles, and avoid raw JSON serialization in TSX.

## Consequences

English legal routes cannot regress to Chinese clauses or drift structurally while translated headings remain free to differ.

See [archived source comments](archive/source-comments/0140-legal-copy-is-language-specific-and-structurally-stable.md).
