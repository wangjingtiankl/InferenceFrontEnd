---
status: accepted
date: 2026-11-28
---

# Frontend ADR-0189: Generated types remain the default source

## Context

Contracts and invoices import generated schemas and reject parallel hand-maintained shapes.

## Decision

Use generated OpenAPI types wherever schemas exist and document only the narrow places where the console must refine or constrain them.

## Consequences

Backend schema changes flow into the console without maintaining a second unchecked contract.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/lib/resources/contracts.ts:4`, `src/lib/resources/contracts.ts:5`

```text
// Types come from the generated openapi.d.ts (schemas added when the backend
// backfilled docs/openapi.yaml) — do not hand-maintain parallel shapes.
```

### `src/lib/resources/invoices.ts:7`

```text
// Types come from the generated openapi.d.ts (InvoiceRequest/RequestInvoiceInput
```
