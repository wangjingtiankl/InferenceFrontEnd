---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0113-generated-public-rate-card-and-machine-fact-boundary.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 9569bff2dddd063d8807ba4c511d158dfeec94fe6e5700535150faaac8694514
---

# Frontend ADR-0113: Generated public rate card and machine-fact boundary

## Context

Landing and calculator prices must come from the platform's generated measurements without publishing internal capability or pricing facts.

## Decision

Use the generated rate card as the only price source, publish no price for unmeasured workloads, round declarations upward, derive starting prices and content-anchored edition dates from the artifact, and ban machine facts from public source, locale keys, and inline fallback copy.

## Consequences

Public surfaces cannot diverge or guess prices, readers can identify the cached price edition, and internal GPU bands or shadow SKU data cannot leak into the public bundle.

See [archived source comments](archive/source-comments/0113-generated-public-rate-card-and-machine-fact-boundary.md).
