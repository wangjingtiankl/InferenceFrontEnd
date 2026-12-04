---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0412-public-pricing-tier-selector-is-single-choice-and-accessible.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 931be37ba95635bc740ed384e0f692e95fe0077873be8151593bb2b7bf574f46
---

# Frontend ADR-0412: Public pricing tier selector is single-choice and accessible

## Context

pricing.tsx switches duration tiers with a tab-like control and defaults to day pricing.

## Decision

Show one tier at a time, default to the lowest public starting tier without implying recommendation, and retain tablist keyboard and selected-state semantics.

## Consequences

Users are not shown contradictory bundles and can operate the selector with a keyboard or screen reader.

See [archived source comments](archive/source-comments/0412-public-pricing-tier-selector-is-single-choice-and-accessible.md).
