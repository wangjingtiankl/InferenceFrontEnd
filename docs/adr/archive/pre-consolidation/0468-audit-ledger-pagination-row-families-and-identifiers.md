---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0468-audit-ledger-pagination-row-families-and-identifiers.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: c5fca73aed78e0850e8473e89035ce7bae0f6563cf631d4562164b1f777a339e
---

# Frontend ADR-0468: Audit ledger pagination row families and identifiers

## Context

Audit reads mix framework events with mutation-audit rows and use keyset pagination.

## Decision

The total includes the cursor condition and is meaningful on the first page. ULID-shaped ids sort with createdAt. Mutation rows derive action, resource type/id, and request bookkeeping consistently; rejected pre-session calls use anonymous. Timestamps are compared as instants, not strings.

## Consequences

Keyset walks remain stable and audit rows retain the backend shape. The test prose mentions +08:00 while its fixture uses +00:00; the instant-comparison rule is still valid.

See [archived source comments](archive/source-comments/0468-audit-ledger-pagination-row-families-and-identifiers.md).
