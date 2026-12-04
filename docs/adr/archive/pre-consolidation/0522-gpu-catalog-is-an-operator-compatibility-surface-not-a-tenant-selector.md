---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0522-gpu-catalog-is-an-operator-compatibility-surface-not-a-tenant-selector.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 19b44bd551b775aaa3bb9e105c97f94db2ffe93d3b594b12a6bf70e33009386d
---

# Frontend ADR-0522: GPU catalog is an operator compatibility surface, not a tenant selector

## Context

Backend catalog remains for operator tooling; console no longer chooses cards.

## Decision

Offerings expose spec/preemptible only, no provider/pricing key. H20 fixture has an 8-card chassis to exercise multi-GPU. Node acquire/status/release are admin-only with no tenant mock route.

## Consequences

Operator data remains without a tenant GPU picker or pricing leak.

See [archived source comments](archive/source-comments/0522-gpu-catalog-is-an-operator-compatibility-surface-not-a-tenant-selector.md).
