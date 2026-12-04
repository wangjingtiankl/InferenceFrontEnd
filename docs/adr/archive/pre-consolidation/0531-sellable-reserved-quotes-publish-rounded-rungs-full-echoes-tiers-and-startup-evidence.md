---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0531-sellable-reserved-quotes-publish-rounded-rungs-full-echoes-tiers-and-startup-evidence.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 5e11cdb29069037a5441754b28f45c0c00a4d91b2b903f5830770e6e36be3c28
---

# Frontend ADR-0531: Sellable reserved quotes publish rounded rungs, full echoes, tiers, and startup evidence

## Context

A sellable quote must describe exactly what is billed and delivered.

## Decision

Declarations round up to sold rungs; echo carries full priced model/version/declaration. Four all-inclusive tiers run day/week/month/quarter and are available without warm-up. Startup class/window have no machine or ready time because quote has no anchor.

## Consequences

Preview and billing share the rounded promise and UI invents no ready timestamp.

See [archived source comments](archive/source-comments/0531-sellable-reserved-quotes-publish-rounded-rungs-full-echoes-tiers-and-startup-evidence.md).
