---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0395-landing-comparison-ratios-require-a-meaningful-cash-cost-baseline.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 4bd663f5e1cc0d999c0e6fc2164660a7015011c636199e2ae5ce3ec5aa2f5943
---

# Frontend ADR-0395: Landing comparison ratios require a meaningful cash-cost baseline

## Context

compare.tsx decides when to display savings ratios against self-hosting.

## Decision

Show ratio claims only when self-host monthly cash cost is at least the comparable monthly package price; omit a ratio otherwise.

## Consequences

Degenerate denominators and misleading above-cost ratios are suppressed.

See [archived source comments](archive/source-comments/0395-landing-comparison-ratios-require-a-meaningful-cash-cost-baseline.md).
