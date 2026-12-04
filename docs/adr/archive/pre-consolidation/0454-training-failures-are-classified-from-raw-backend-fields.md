---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0454-training-failures-are-classified-from-raw-backend-fields.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 7582ed133664c2649861152dcd5964940f50d10da1fa191df314679eab11792b
---

# Frontend ADR-0454: Training failures are classified from raw backend fields

## Context

useJobActions inspects wire failures before display components receive them.

## Decision

Classify using raw error code and metadata only; never infer categories from localized or rendered strings.

## Consequences

Error taxonomy remains stable across languages and UI copy changes.

See [archived source comments](archive/source-comments/0454-training-failures-are-classified-from-raw-backend-fields.md).
