---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0345-invoice-validation-mirrors-backend-tax-rules.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 3dfa65f4eb0b1cbf138ca0182292050206378c4314f9b4907b7f7e52288e165a
---

# Frontend ADR-0345: Invoice validation mirrors backend tax rules

## Context

Company invoice titles require a tax identifier under the backend schema.

## Decision

Mirror that requirement in client-side submit validation.

## Consequences

The form rejects requests the backend would reject without redefining the wire rule locally.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/billing/useInvoiceRequest.ts:52`

```text
// Client-side mirror of the backend Zod rules: company title requires taxId.
```
