---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0540-serverless-estimate-and-create-preserve-mapped-200-verdicts-and-operator-gating.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: acdb11b6cbaf3d8f22bab5cc44f216364809888ce84eb0163b48b892563e3e08
---

# Frontend ADR-0540: Serverless estimate and create preserve mapped 200 verdicts and operator gating

## Context

Estimate is tenant-visible; create is operator-only.

## Decision

Four-field estimate maps errors to status/warnings, uses 1.3x redundancy and ~800/param-billions TPS. Create maps sold-out/undeployable/unknown to 200 pending; soldout name forces queuing and success creates pollable metered row. Create is roster-gated; estimate publishes no row; serverless row has no promise.

## Consequences

Pending UI works without raw errors, tenants cannot create, and no package promise is fabricated.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/handlers/registry/sizing.ts:16`, `mock/handlers/registry/sizing.ts:17`, `mock/handlers/registry/sizing.ts:18`, `mock/handlers/registry/sizing.ts:19`, `mock/handlers/registry/sizing.ts:20`, `mock/handlers/registry/sizing.ts:37`, `mock/handlers/registry/sizing.ts:38`, `mock/handlers/registry/sizing.ts:39`, `mock/handlers/registry/sizing.ts:40`, `mock/handlers/registry/sizing.ts:41`, `mock/handlers/registry/sizing.ts:42`, `mock/handlers/registry/sizing.ts:48`, `mock/handlers/registry/sizing.ts:49`, `mock/handlers/registry/sizing.ts:50`, `mock/handlers/registry/sizing.ts:51`, `mock/handlers/registry/sizing.ts:62`, `mock/handlers/registry/sizing.ts:104`, `mock/handlers/registry/sizing.ts:105`

```text
// The four-field user view (gpu-sizing serverlessEstimateSchema): errors
// never cross the wire raw — the backend maps SaasKitErrors into a
// {status, warnings} estimate (mapServerlessError), so the sold-out demo
// trigger below answers 200 too. 1.3× redundancy over the internal token cost
// unit; ~800/paramB tokens/s single-stream (parameterCount is in billions).
// POST /deployments/serverless — capacity-checked create. Sold out /
// undeployable / unknown version all answer 200 with deploymentId:'pending'
// and a mapped status ('queuing'|'needs_attention'|'undeployable'), exactly
// like the backend's mapServerlessError fallback; a model named *soldout*
// forces that branch so the wizard's pending state is demoable. Success
// creates a real row (billingMode 'metered') so the wizard can poll it.
// ADR-0041: the serverless CREATE is operator-roster-gated
// (`requireMeteredOperator` → 403 deployment-lifecycle.OPERATOR_ONLY) —
// like the metered create. The FREE ESTIMATE above is not: it publishes
// no row and no machine.
// mapped no-row response (backend catches the SaasKitError → 200 pending)
// ADR-0052 (#47) — a serverless row promises nothing: no declared
// spec, no package term.
```

### `mock/handlers/util.ts:242`

```text
// internal token cost unit × 1.3 redundancy
```
