---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0304-audit-history-is-a-read-only-identity-scoped-keyset-walk.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: cf89fc1acc0ce87ccd8fd86f32b19097d2a4923b769ac583542150a818f28520
---

# Frontend ADR-0304: Audit history is a read-only identity-scoped keyset walk

## Context

The audit page exposes the platform-owned mutation ledger through a URL-filtered, newest-first list. Tests exercise the wire semantics and the asynchronous walk, not a client-written audit record.

## Decision

Filters remain shareable URL state, with calendar days converted to instants only at the request edge. The cursor is the previous page id, total is meaningful only on page one because the backend applies the cursor to the count, and the shared keyset-walk identity is org plus filter set so late pages cannot mutate a newer walk.

## Consequences

The console must not recompute a global total from later pages, must not merge a response after an org or filter switch, and must keep the audit surface read-only. Reproducible links and first-page totals depend on preserving these wire semantics.

See [archived source comments](archive/source-comments/0304-audit-history-is-a-read-only-identity-scoped-keyset-walk.md).
