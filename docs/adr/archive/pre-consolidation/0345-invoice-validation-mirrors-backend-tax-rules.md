---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0345-invoice-validation-mirrors-backend-tax-rules.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 6a47828694e42dba1bd0ecf02b3733e3b118e85e6069200d80071c8abb6a0964
---

# Frontend ADR-0345: Invoice validation mirrors backend tax rules

## Context

Company invoice titles require a tax identifier under the backend schema.

## Decision

Mirror that requirement in client-side submit validation.

## Consequences

The form rejects requests the backend would reject without redefining the wire rule locally.

See [archived source comments](archive/source-comments/0345-invoice-validation-mirrors-backend-tax-rules.md).
