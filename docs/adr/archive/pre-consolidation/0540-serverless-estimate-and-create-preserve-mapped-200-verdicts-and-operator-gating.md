---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0540-serverless-estimate-and-create-preserve-mapped-200-verdicts-and-operator-gating.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 76690d9c34a7cc810b2a7946e4d284071be73d66c4e7a4d9f410a0d03d732217
---

# Frontend ADR-0540: Serverless estimate and create preserve mapped 200 verdicts and operator gating

## Context

Estimate is tenant-visible; create is operator-only.

## Decision

Four-field estimate maps errors to status/warnings, uses 1.3x redundancy and ~800/param-billions TPS. Create maps sold-out/undeployable/unknown to 200 pending; soldout name forces queuing and success creates pollable metered row. Create is roster-gated; estimate publishes no row; serverless row has no promise.

## Consequences

Pending UI works without raw errors, tenants cannot create, and no package promise is fabricated.

See [archived source comments](archive/source-comments/0540-serverless-estimate-and-create-preserve-mapped-200-verdicts-and-operator-gating.md).
