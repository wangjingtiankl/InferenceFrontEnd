---
status: accepted
date: 2026-11-28
---

# Frontend ADR-0434: Observability inspection exposes purchase facts, not hidden machine details

## Context

InspectSection renders deployment observability details.

## Decision

Expose the reserved purchase promise and observable runtime facts without adding hidden machine inventory.

## Consequences

Diagnosis remains useful while public and reserved surfaces stay within their disclosure contract.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/observability/InspectSection.tsx:134`, `src/pages/observability/InspectSection.tsx:135`, `src/pages/observability/InspectSection.tsx:136`

```text
// ADR-0052 / #47: the deployment row carries a purchase PROMISE, not
// a machine — so the inspect view shows the declared spec (when the
// row has one) instead of card type, parallelism and idle timeout.
```
