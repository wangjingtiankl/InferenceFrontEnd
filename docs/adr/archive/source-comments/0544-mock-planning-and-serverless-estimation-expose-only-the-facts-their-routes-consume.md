---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0544-mock-planning-and-serverless-estimation-expose-only-the-facts-their-routes-consume.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 9df04677b83a4f03d5dd32da074ee28097ddb18de6de950638a20cbab1cf9a7f
---

# Frontend ADR-0544: Mock planning and serverless estimation expose only the facts their routes consume

## Context

Create needs GPU type/count; estimate needs four-field tenant view.

## Decision

planFromDetection returns only type/count; detailed plan belongs to backend. serverlessEstimate uses parameterCount in billions and token-cost unit for TPS, tier, price, status, warnings.

## Consequences

No unused plan surface is invented and estimate matches sizing resource.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/handlers/util.ts:155`, `mock/handlers/util.ts:231`, `mock/handlers/util.ts:232`, `mock/handlers/util.ts:233`

```text
/** The GPU a detection fits on — the only two plan facts the mock's serverless
 *  create reads (gpuType + gpuCount). The full plan surface (vram breakdown,
 *  runtime config, cost preview) belongs to the backend; nothing here reads it. */
// Serverless four-field user view (gpu-sizing serverlessEstimateSchema /
// frontend-contract §7.2) — the mock's throughput heuristic over the internal
// token cost unit. parameterCount is in billions (detectFromName convention).
```
