---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0393-landing-comparison-axes-compare-operations-not-idle-utilization.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 3c620b968a051fa1d5406703c32d7e8061f27f54dcd0a0f68b7f972caf631748
---

# Frontend ADR-0393: Landing comparison axes compare operations, not idle utilization

## Context

compare.tsx labels the public legacy-GPU comparison and explains its axes.

## Decision

Compare operational dimensions and workload outcomes; do not use idle utilization or unsupported machine-specific advantages as the axis.

## Consequences

The comparison supports the reserved-access value proposition without inventing benchmark data.

See [archived source comments](archive/source-comments/0393-landing-comparison-axes-compare-operations-not-idle-utilization.md).
