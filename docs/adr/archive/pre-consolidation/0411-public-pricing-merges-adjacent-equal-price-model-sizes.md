---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0411-public-pricing-merges-adjacent-equal-price-model-sizes.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 15af3634b64d5445695f164feff9d20fe4165c94812010931e257fc6dbb56e5b
---

# Frontend ADR-0411: Public pricing merges adjacent equal-price model sizes

## Context

pricing.tsx renders model-size ranges from rate-card entries.

## Decision

Merge only adjacent sizes that share a price into an interval; preserve gaps and do not collapse differing prices.

## Consequences

The displayed range accurately summarizes the generated rate card without inventing intermediate prices.

See [archived source comments](archive/source-comments/0411-public-pricing-merges-adjacent-equal-price-model-sizes.md).
