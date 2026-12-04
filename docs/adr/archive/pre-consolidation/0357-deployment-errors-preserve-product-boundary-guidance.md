---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0357-deployment-errors-preserve-product-boundary-guidance.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: eecc0c6bdff771672943edf15d8acb87393fb61078c2461d3e141b2cde2d3221
---

# Frontend ADR-0357: Deployment errors preserve product-boundary guidance

## Context

Reserved menu and deployment failures include product-boundary and stale-session cases whose meaning cannot be reduced to a raw wire leaf.

## Decision

Route errors through the deployments error taxonomy, preserving mapped operator/product guidance and the standard fallback for unmapped codes.

## Consequences

An out-of-scope model names the licence/delivery route instead of telling the buyer merely to choose a smaller model.

See [archived source comments](archive/source-comments/0357-deployment-errors-preserve-product-boundary-guidance.md).
