---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0522-gpu-catalog-is-an-operator-compatibility-surface-not-a-tenant-selector.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 662577ecdc552d90ed65116b260900f25f7f8fce1df436113e2f1a5ab7c9dc6d
---

# Frontend ADR-0522: GPU catalog is an operator compatibility surface, not a tenant selector

## Context

Backend catalog remains for operator tooling; console no longer chooses cards.

## Decision

Offerings expose spec/preemptible only, no provider/pricing key. H20 fixture has an 8-card chassis to exercise multi-GPU. Node acquire/status/release are admin-only with no tenant mock route.

## Consequences

Operator data remains without a tenant GPU picker or pricing leak.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/handlers/registry/deployments.ts:72`, `mock/handlers/registry/deployments.ts:73`, `mock/handlers/registry/deployments.ts:74`, `mock/handlers/registry/deployments.ts:75`, `mock/handlers/registry/deployments.ts:76`, `mock/handlers/registry/deployments.ts:77`, `mock/handlers/registry/deployments.ts:86`, `mock/handlers/registry/deployments.ts:87`, `mock/handlers/registry/deployments.ts:96`, `mock/handlers/registry/deployments.ts:97`, `mock/handlers/registry/deployments.ts:98`

```text
// Backend shape: { catalog: { specs, offerings, lastRefreshedAt } } — tenant
// view carries {spec, preemptible} offerings only: no providerId, no
// pricePerGpuHour, no pricing key (issue 11 item 3).
// The envelope peel leaves {catalog}; no console consumer digs it any
// more (ADR-0052: the tenant never picks a card), so the route mirrors
// the backend's shape for operator tooling only.
// ADR-0045 multi-GPU fixture: the H20 fleet stocks an 8-card chassis —
// a second offering per gpuType is how a multi-card formation shows up.
// (gpu/nodes acquire/status/release are operator-only /admin routes — never
// edge-proxied, not part of the tenant contract — so the mock serves no
// tenant path for them.)
```
