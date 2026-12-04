---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0364-a-quote-is-a-single-expiring-mutation.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 4849f1f312769f37bf3b09864fdbd3f3f8750cdab2e0b4f549d7ca4ad9010ab4
---

# Frontend ADR-0364: A quote is a single expiring mutation

## Context

A quote is a priced promise with its own handle and expiry, and the wizard may hold only one at a time.

## Decision

Model quoting as a mutation rather than a query cache entry.

## Consequences

Quote state has one explicit lifecycle and cannot be mistaken for indefinitely reusable server data.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/deployments/useReservedPath.ts:144`, `src/pages/deployments/useReservedPath.ts:145`, `src/pages/deployments/useReservedPath.ts:146`

```text
// The QUOTE. It is a mutation, not a query: a quote is a priced promise
// with a life of its own (a handle, an expiry), and the console may hold
// exactly one at a time.
```
