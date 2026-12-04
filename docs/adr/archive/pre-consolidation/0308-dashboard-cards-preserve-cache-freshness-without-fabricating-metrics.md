---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0308-dashboard-cards-preserve-cache-freshness-without-fabricating-metrics.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 9e4b7b3ea309e0d2a1e04d72f360b867eaf11ec8805450ba3b2d0105ea2cae28
---

# Frontend ADR-0308: Dashboard cards preserve cache freshness without fabricating metrics

## Context

Dashboard summaries combine model readiness, evaluation activity, training limits, wallet totals, announcements, and health. Several of these resources are shared with other pages or can change after their primary page unmounts.

## Decision

Available versions are read per listed model through the shared detail cache with a bounded list. Evaluation cards keep polling after the Eval page unmounts, training capacity uses the same backend limits source as launch, committed-org wallet totals are reconstructed from balance entries, and announcements use a non-org key shared with Landing with a long stale time and no polling. Missing metrics remain absent and the Layout health probe is not duplicated.

## Consequences

Dashboard badges must not freeze at stale states, quota and wallet numbers must retain their authoritative sources, announcement cache identity must survive page changes, and absent metrics or health data must not be replaced with invented values or duplicate probes.

See [archived source comments](archive/source-comments/0308-dashboard-cards-preserve-cache-freshness-without-fabricating-metrics.md).
