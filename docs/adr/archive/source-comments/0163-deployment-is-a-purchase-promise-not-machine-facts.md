---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0163-deployment-is-a-purchase-promise-not-machine-facts.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 8067ec5233feb6538e3e8ecc966e6bf0c629e236a31ea0501e99ac63d8d7e452
---

# Frontend ADR-0163: Deployment is a purchase promise, not machine facts

## Context

The tenant-facing Deployment type drops infrastructure fields and adds nullable reserved promise fields.

## Decision

Expose only the declared spec and reserved window the tenant bought; allow legacy rows to have neither promise field.

## Consequences

Historical packages render as legacy instead of fabricating a promise, and machine topology never crosses the tenant wire.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/types/api.ts:97`, `src/types/api.ts:98`, `src/types/api.ts:99`, `src/types/api.ts:100`, `src/types/api.ts:102`, `src/types/api.ts:103`, `src/types/api.ts:104`, `src/types/api.ts:105`

```text
// ADR-0052 / #47 — the tenant-facing deployment entity is a PURCHASE PROMISE,
// not a set of machine facts. The row lost gpuType / gpuCount / TP / PP /
// runtimeConfig / idleTimeoutSeconds and gained the declared spec it was sold
// against plus the reserved window.
// Hand-refined: the generated schema is the source of truth for the KEPT
// fields; the machine fields are dropped and the two promise fields are added
// here, both NULLABLE — a row bought before #47 carries neither and the
// console renders it as a 历史包 badge rather than inventing a promise for it.
```
