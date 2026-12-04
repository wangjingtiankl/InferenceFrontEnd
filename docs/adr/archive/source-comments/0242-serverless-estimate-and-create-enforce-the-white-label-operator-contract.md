---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0242-serverless-estimate-and-create-enforce-the-white-label-operator-contract.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: b4d2bc13cf161f403da8cb4eb0f1011277fcd3272366580d2d0674ed5788ae8a
---

# Frontend ADR-0242: Serverless estimate and create enforce the white-label operator contract

## Context

Tenants can request a free estimate, but metered creation is operator-roster gated.

## Decision

Consume only the four-field estimate, require a detected available version, understand the wrapper and pending sentinel, start explicitly, poll the created deployment, and fail closed on eligibility while loading.

## Consequences

No GPU field reaches the tenant UI, unsellable versions create no row, and unauthorized users never see a doomed submit.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/ServerlessEstimatePanel.tsx:19`, `src/components/ServerlessEstimatePanel.tsx:40`, `src/components/ServerlessEstimatePanel.tsx:41`, `src/components/ServerlessEstimatePanel.tsx:57`, `src/components/ServerlessEstimatePanel.tsx:87`, `src/components/ServerlessEstimatePanel.tsx:89`, `src/components/ServerlessEstimatePanel.tsx:122`, `src/components/ServerlessEstimatePanel.tsx:123`, `src/components/ServerlessEstimatePanel.tsx:124`

```text
/**
 * Serverless estimate + one-click deploy (POST /sizing/serverless-estimate →
 * POST /deployments/serverless → PATCH {action:'start'} → poll), wired to the
 * real backend's four-field user view (no gpuType crosses the wire —
 * deployment-lifecycle module.ts, frontend-contract §7.2).
 * Wire types live in @/lib/resources/sizing.
 */
// Only detected+available versions are estimable — the endpoint requires the
// cached DetectionResult and 422s otherwise (mapped into status undeployable).
// {estimate: {...}} → peeler's 'estimate' exception returns the estimate object.
// deploymentId 'pending' = no row was created (sold out / undeployable).
// Bring-up is explicit on the control plane: PATCH {action:'start'}.
// ADR-0041: metered serverless deploys are operator-roster-gated — the
// eligibility read hides the one-click deploy instead of surfacing
// deployment-lifecycle.OPERATOR_ONLY at submit. Fail closed while loading.
```
