---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0544-mock-planning-and-serverless-estimation-expose-only-the-facts-their-routes-consume.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 435520647962189e91a85f1cab76aa4b6705e43da9957fd7f36aa8a1246973a6
---

# Frontend ADR-0544: Mock planning and serverless estimation expose only the facts their routes consume

## Context

Create needs GPU type/count; estimate needs four-field tenant view.

## Decision

planFromDetection returns only type/count; detailed plan belongs to backend. serverlessEstimate uses parameterCount in billions and token-cost unit for TPS, tier, price, status, warnings.

## Consequences

No unused plan surface is invented and estimate matches sizing resource.

See [archived source comments](archive/source-comments/0544-mock-planning-and-serverless-estimation-expose-only-the-facts-their-routes-consume.md).
