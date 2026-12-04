---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0272-dynamic-card-stroke-and-filter-use-custom-properties.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 1196de8b7c8ef68b80f8999d2e930b1b09f27fa11a926c292ebf9f942c12c203
---

# Frontend ADR-0272: Dynamic card stroke and filter use custom properties

## Context

SVG presentation attributes are overridden by CSS card rules.

## Decision

Drive card outline and filter through --cStroke and --cFilter.

## Consequences

Active card highlights remain visible under the stylesheet cascade.

See [archived source comments](archive/source-comments/0272-dynamic-card-stroke-and-filter-use-custom-properties.md).
